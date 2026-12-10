import { EventEmitter } from 'node:events';
import type { Envelope, LoginData, SendInfo } from 'smtp-connection';
import type { SmtpConnectionLike } from '../../src/smtp-client.js';

export interface FakeSmtpBehavior {
  connectError?: Error;
  loginError?: Error;
  sendError?: Error;
  sendInfo?: SendInfo;
}

export class FakeSmtpConnection extends EventEmitter implements SmtpConnectionLike {
  connects = 0;
  logins = 0;
  sends = 0;
  quits = 0;
  closes = 0;
  lastEnvelope: Envelope | undefined;
  lastMessage: Buffer | string | undefined;

  constructor(private readonly behavior: FakeSmtpBehavior = {}) {
    super();
  }

  connect(callback?: (err?: Error | null) => void): void {
    this.connects += 1;
    if (this.behavior.connectError !== undefined) {
      callback?.(this.behavior.connectError);
      return;
    }
    callback?.();
  }

  login(_auth: LoginData, callback: (err: Error | null, success?: boolean) => void): void {
    this.logins += 1;
    if (this.behavior.loginError !== undefined) {
      callback(this.behavior.loginError);
      return;
    }
    callback(null, true);
  }

  send(
    envelope: Envelope,
    message: Buffer | string,
    callback: (err: Error | null, info?: SendInfo) => void,
  ): void {
    this.sends += 1;
    this.lastEnvelope = envelope;
    this.lastMessage = message;
    if (this.behavior.sendError !== undefined) {
      callback(this.behavior.sendError);
      return;
    }
    callback(null, this.behavior.sendInfo);
  }

  quit(): void {
    this.quits += 1;
  }

  close(): void {
    this.closes += 1;
  }
}

export function smtpError(
  message: string,
  options: { code?: string; responseCode?: number; command?: string } = {},
): Error {
  const error = new Error(message) as Error & {
    code?: string;
    responseCode?: number;
    command?: string;
  };
  if (options.code !== undefined) {
    error.code = options.code;
  }
  if (options.responseCode !== undefined) {
    error.responseCode = options.responseCode;
  }
  if (options.command !== undefined) {
    error.command = options.command;
  }
  return error;
}
