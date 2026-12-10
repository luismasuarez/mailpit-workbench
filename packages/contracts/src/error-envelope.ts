const ERROR_CODES = [
  'MAILPIT_UNREACHABLE',
  'MAILPIT_VERSION_UNSUPPORTED',
  'MAILPIT_CHAOS_DISABLED',
  'MAILPIT_RELAY_DISABLED',
  'MAILPIT_SPAM_DISABLED',
  'MAILPIT_UNAUTHORIZED',
  'MAILPIT_REQUEST_INVALID',
  'MAILPIT_RATE_LIMITED',
  'MAILPIT_UPSTREAM_ERROR',
  'MAILPIT_SMTP_REJECTED',
  'RUN_LEASE_BUSY',
  'FIXTURE_INVALID',
  'TEMPLATE_RENDER_FAILED',
  'MESSAGE_NOT_FOUND',
  'MESSAGE_PRUNED',
  'ASSERTION_FAILED',
  'LIMIT_EXCEEDED',
  'DESTRUCTIVE_CONFIRMATION_REQUIRED',
  'NOT_FOUND',
  'INTERNAL_ERROR',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ErrorEnvelope {
  error: {
    code: ErrorCode;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

const ERROR_CODE_SET = new Set<string>(ERROR_CODES);

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && ERROR_CODE_SET.has(value);
}

export function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false;
  }

  const error = value.error;
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  return (
    'code' in error &&
    isErrorCode(error.code) &&
    'message' in error &&
    typeof error.message === 'string' &&
    'requestId' in error &&
    typeof error.requestId === 'string' &&
    (!('details' in error) || error.details !== undefined)
  );
}

export { ERROR_CODES };
