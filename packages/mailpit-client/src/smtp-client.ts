import SMTPConnection, {
  type Envelope,
  type LoginData,
  type SendInfo,
  type SMTPConnectionOptions,
} from 'smtp-connection';
import { MAILPIT_DEFAULT_SMTP_TIMEOUT_MS } from './constants.js';
import { MailpitError, mapSmtpError } from './errors.js';
import type { MailpitSmtpAuth } from './types.js';

export interface RawMessage {
  from: string;
  to: string[];
  raw: Buffer | string;
  size?: number;
}

export interface SmtpSendResult {
  accepted: string[];
  rejected: string[];
  response: string;
}

export interface SmtpConnectionLike {
  connect(callback?: (err?: Error | null) => void): void;
  login(auth: LoginData, callback: (err: Error | null, success?: boolean) => void): void;
  send(
    envelope: Envelope,
    message: Buffer | string,
    callback: (err: Error | null, info?: SendInfo) => void,
  ): void;
  quit(): void;
  close(): void;
  once(event: 'error', listener: (err: Error) => void): this;
}

export interface MailpitSmtpClientOptions {
  host: string;
  port: number;
  secure?: boolean;
  requireTls?: boolean;
  ignoreTls?: boolean;
  auth?: MailpitSmtpAuth;
  timeoutMs?: number;
  beforeSend?: () => Promise<void> | void;
  createConnection?: (options: SMTPConnectionOptions) => SmtpConnectionLike;
}

function validateAddress(address: string, field: string): void {
  if (typeof address !== 'string' || address.trim().length === 0 || /[\r\n<>]/.test(address)) {
    throw new MailpitError('MAILPIT_REQUEST_INVALID', field + ' address is invalid', {
      operation: 'smtp.sendRaw',
    });
  }
}

export class MailpitSmtpClient {
  private readonly host: string;
  private readonly port: number;
  private readonly secure: boolean;
  private readonly requireTls: boolean;
  private readonly ignoreTls: boolean;
  private readonly auth: MailpitSmtpAuth | undefined;
  private readonly timeoutMs: number;
  private readonly beforeSend: (() => Promise<void> | void) | undefined;
  private readonly createConnection: (options: SMTPConnectionOptions) => SmtpConnectionLike;

  constructor(options: MailpitSmtpClientOptions) {
    if (typeof options.host !== 'string' || options.host.trim().length === 0) {
      throw new Error('MailpitSmtpClient host is required');
    }
    if (!Number.isInteger(options.port) || options.port < 1 || options.port > 65535) {
      throw new Error('MailpitSmtpClient port is invalid');
    }
    if (options.secure === true && options.requireTls === true) {
      throw new Error('MailpitSmtpClient secure and requireTls are mutually exclusive');
    }
    if (
      options.auth !== undefined &&
      (options.auth.username.length === 0 || options.auth.password.length === 0)
    ) {
      throw new Error('MailpitSmtpClient auth requires username and password');
    }

    this.host = options.host;
    this.port = options.port;
    this.secure = options.secure === true;
    this.requireTls = options.requireTls === true;
    this.ignoreTls = options.ignoreTls ?? (!this.secure && !this.requireTls);
    this.auth = options.auth;
    this.timeoutMs = options.timeoutMs ?? MAILPIT_DEFAULT_SMTP_TIMEOUT_MS;
    this.beforeSend = options.beforeSend;
    this.createConnection =
      options.createConnection ?? ((connectionOptions) => new SMTPConnection(connectionOptions));
  }

  async sendRaw(message: RawMessage): Promise<SmtpSendResult> {
    validateAddress(message.from, 'from');
    if (!Array.isArray(message.to) || message.to.length === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'At least one recipient is required', {
        operation: 'smtp.sendRaw',
      });
    }
    for (const address of message.to) {
      validateAddress(address, 'to');
    }

    const raw = message.raw;
    const rawSize = Buffer.isBuffer(raw) ? raw.byteLength : Buffer.byteLength(raw);
    if (rawSize === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'The raw message is empty', {
        operation: 'smtp.sendRaw',
      });
    }

    if (this.beforeSend !== undefined) {
      await this.beforeSend();
    }

    const connection = this.createConnection({
      host: this.host,
      port: this.port,
      name: 'mailpit-workbench',
      secure: this.secure,
      ignoreTLS: this.ignoreTls,
      requireTLS: this.requireTls,
      opportunisticTLS: false,
      connectionTimeout: this.timeoutMs,
      greetingTimeout: this.timeoutMs,
      socketTimeout: this.timeoutMs,
    });

    const size = message.size ?? rawSize;

    return new Promise<SmtpSendResult>((resolve, reject) => {
      let settled = false;

      const fail = (error: unknown): void => {
        if (settled) {
          return;
        }
        settled = true;
        try {
          connection.close();
        } catch {
          // The socket may already be closed after a chaos rejection.
        }
        reject(mapSmtpError(error, 'smtp.sendRaw'));
      };

      const succeed = (info: SendInfo | undefined): void => {
        if (settled) {
          return;
        }
        settled = true;
        try {
          connection.quit();
        } catch {
          // The message was accepted; a quit failure must not duplicate it.
        }
        resolve({
          accepted: info?.accepted ?? [],
          rejected: info?.rejected ?? [],
          response: info?.response ?? '',
        });
      };

      connection.once('error', (error) => fail(error));
      connection.connect((connectError) => {
        if (settled) {
          return;
        }
        if (connectError) {
          fail(connectError);
          return;
        }

        const send = (): void => {
          if (settled) {
            return;
          }
          connection.send({ from: message.from, to: message.to, size }, raw, (sendError, info) => {
            if (sendError) {
              fail(sendError);
              return;
            }
            succeed(info);
          });
        };

        if (this.auth !== undefined) {
          connection.login({ user: this.auth.username, pass: this.auth.password }, (authError) => {
            if (settled) {
              return;
            }
            if (authError) {
              fail(authError);
              return;
            }
            send();
          });
        } else {
          send();
        }
      });
    });
  }
}
