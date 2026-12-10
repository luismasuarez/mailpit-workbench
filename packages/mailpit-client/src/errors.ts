import type { ErrorCode } from '@mpw/contracts';
import { RetryFetchError } from './http.js';

export interface MailpitErrorOptions {
  operation: string;
  status?: number;
  details?: Record<string, unknown>;
  cause?: unknown;
}

export class MailpitError extends Error {
  readonly code: ErrorCode;
  readonly operation: string;
  readonly status?: number;
  readonly details?: Record<string, unknown>;

  constructor(code: ErrorCode, message: string, options: MailpitErrorOptions) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'MailpitError';
    this.code = code;
    this.operation = options.operation;
    if (options.status !== undefined) {
      this.status = options.status;
    }
    if (options.details !== undefined) {
      this.details = options.details;
    }
  }

  toLogObject(): Record<string, unknown> {
    const log: Record<string, unknown> = {
      code: this.code,
      operation: this.operation,
    };
    if (this.status !== undefined) {
      log.status = this.status;
    }
    const reason = this.details?.['reason'];
    if (typeof reason === 'string') {
      log.reason = reason;
    }
    if (this instanceof MailpitSmtpError && this.smtpCode !== undefined) {
      log.smtpCode = this.smtpCode;
    }
    return log;
  }
}

export class MailpitSmtpError extends MailpitError {
  readonly smtpCode?: number;
  readonly command?: string;

  constructor(
    code: ErrorCode,
    message: string,
    options: MailpitErrorOptions & { smtpCode?: number; command?: string },
  ) {
    super(code, message, options);
    this.name = 'MailpitSmtpError';
    if (options.smtpCode !== undefined) {
      this.smtpCode = options.smtpCode;
    }
    if (options.command !== undefined) {
      this.command = options.command;
    }
  }
}

export function isMailpitError(value: unknown): value is MailpitError {
  return value instanceof MailpitError;
}

export function mapNetworkError(error: unknown, operation: string): MailpitError {
  if (error instanceof MailpitError) {
    return error;
  }

  if (error instanceof RetryFetchError) {
    return new MailpitError(
      'MAILPIT_UNREACHABLE',
      error.reason === 'timeout'
        ? 'Mailpit did not respond before the timeout'
        : 'Mailpit is unreachable',
      {
        operation,
        details: { reason: error.reason },
        cause: error,
      },
    );
  }

  return new MailpitError('MAILPIT_UPSTREAM_ERROR', 'Mailpit returned an invalid response', {
    operation,
    cause: error,
  });
}

export interface HttpErrorContext {
  messageScoped?: boolean;
  partId?: string;
  bodyText?: string;
  retryAfterMs?: number;
}

export function mapHttpError(
  status: number,
  operation: string,
  context: HttpErrorContext = {},
): MailpitError {
  const details: Record<string, unknown> = { status };
  if (context.partId !== undefined) {
    details.partId = context.partId;
  }
  if (context.retryAfterMs !== undefined) {
    details.retryAfterMs = context.retryAfterMs;
  }

  const body = (context.bodyText ?? '').toLowerCase();
  let code: ErrorCode;
  let message: string;

  if (status === 400) {
    if (body.includes('chaos is not enabled')) {
      code = 'MAILPIT_CHAOS_DISABLED';
      message = 'Mailpit chaos is not enabled';
    } else if (body.includes('spamassassin') || body.includes('rspamd')) {
      code = 'MAILPIT_SPAM_DISABLED';
      message = 'Mailpit spam checking is not enabled';
    } else {
      code = 'MAILPIT_REQUEST_INVALID';
      message = 'Mailpit rejected the request';
    }
  } else if (status === 401 || status === 403) {
    code = 'MAILPIT_UNAUTHORIZED';
    message = 'Mailpit rejected the credentials';
  } else if (status === 404) {
    code = context.messageScoped ? 'MESSAGE_NOT_FOUND' : 'NOT_FOUND';
    message = context.messageScoped
      ? 'The message was not found in Mailpit'
      : 'The requested Mailpit resource was not found';
  } else if (status === 413) {
    code = 'LIMIT_EXCEEDED';
    message = 'The Mailpit resource exceeds the allowed size';
  } else if (status === 429) {
    code = 'MAILPIT_RATE_LIMITED';
    message = 'Mailpit rate-limited the request';
  } else if (status >= 500) {
    code = 'MAILPIT_UPSTREAM_ERROR';
    message = 'Mailpit returned an upstream error';
  } else {
    code = 'MAILPIT_REQUEST_INVALID';
    message = 'Mailpit rejected the request';
  }

  return new MailpitError(code, `${message} (HTTP ${status}, ${operation})`, {
    operation,
    status,
    details,
  });
}

interface SmtpErrorLike {
  code?: unknown;
  responseCode?: unknown;
  command?: unknown;
}

export function mapSmtpError(error: unknown, operation: string): MailpitError {
  if (error instanceof MailpitError) {
    return error;
  }

  const candidate =
    typeof error === 'object' && error !== null ? (error as SmtpErrorLike) : ({} as SmtpErrorLike);
  const codeName = typeof candidate.code === 'string' ? candidate.code : undefined;
  const smtpCode = typeof candidate.responseCode === 'number' ? candidate.responseCode : undefined;
  const command = typeof candidate.command === 'string' ? candidate.command : undefined;

  const details: Record<string, unknown> = {};
  if (smtpCode !== undefined) {
    details.smtpCode = smtpCode;
  }
  if (command !== undefined) {
    details.command = command;
  }
  if (codeName !== undefined) {
    details.smtpError = codeName;
  }

  let code: ErrorCode;
  let message: string;

  if (codeName === 'EAUTH') {
    code = 'MAILPIT_UNAUTHORIZED';
    message = 'Mailpit SMTP authentication failed';
  } else if (
    codeName === 'ETIMEDOUT' ||
    codeName === 'ECONNECTION' ||
    codeName === 'ESOCKET' ||
    codeName === 'EPROTOCOL' ||
    codeName === 'ETLS'
  ) {
    code = 'MAILPIT_UNREACHABLE';
    message = 'Mailpit SMTP is unreachable';
    details.reason = codeName;
  } else if (smtpCode !== undefined && smtpCode >= 400) {
    code = 'MAILPIT_SMTP_REJECTED';
    message = 'Mailpit SMTP rejected the message';
  } else if (codeName === 'EENVELOPE' || codeName === 'EMESSAGE') {
    code = 'MAILPIT_SMTP_REJECTED';
    message = 'Mailpit SMTP rejected the envelope or message';
  } else if (codeName === 'ESTREAM') {
    code = 'MAILPIT_REQUEST_INVALID';
    message = 'The message stream could not be read';
  } else {
    code = 'MAILPIT_SMTP_REJECTED';
    message = 'Mailpit SMTP rejected the message';
  }

  return new MailpitSmtpError(code, `${message} (${operation})`, {
    operation,
    details,
    ...(smtpCode === undefined ? {} : { smtpCode }),
    ...(command === undefined ? {} : { command }),
  });
}
