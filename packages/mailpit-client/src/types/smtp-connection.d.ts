declare module 'smtp-connection' {
  import { EventEmitter } from 'node:events';

  export interface SMTPConnectionOptions {
    host?: string;
    port?: number;
    secure?: boolean;
    ignoreTLS?: boolean;
    requireTLS?: boolean;
    opportunisticTLS?: boolean;
    name?: string;
    connectionTimeout?: number;
    greetingTimeout?: number;
    socketTimeout?: number;
    localAddress?: string;
    tls?: Record<string, unknown>;
    logger?: unknown;
    debug?: boolean;
    component?: string;
  }

  export interface Envelope {
    from: string;
    to: string[];
    size?: number;
  }

  export interface SendInfo {
    accepted: string[];
    rejected: string[];
    rejectedErrors?: Error[];
    response: string;
  }

  export interface LoginData {
    method?: string;
    user?: string;
    pass?: string;
    credentials?: { user: string; pass: string };
  }

  export interface SMTPError extends Error {
    code?: string;
    response?: string;
    responseCode?: number;
    command?: string;
    rejected?: string[];
    rejectedErrors?: Error[];
  }

  export default class SMTPConnection extends EventEmitter {
    constructor(options: SMTPConnectionOptions);
    connect(callback?: (err?: Error | null) => void): void;
    login(auth: LoginData, callback: (err: Error | null, success?: boolean) => void): void;
    send(
      envelope: Envelope,
      message: Buffer | string,
      callback: (err: Error | null, info?: SendInfo) => void,
    ): void;
    quit(): void;
    close(): void;
  }
}
