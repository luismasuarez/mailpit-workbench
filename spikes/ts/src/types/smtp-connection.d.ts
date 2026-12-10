declare module "smtp-connection" {
  import { EventEmitter } from "node:events";

  export interface SMTPConnectionOptions {
    host: string;
    port: number;
    ignoreTLS?: boolean;
    opportunisticTLS?: boolean;
    requireTLS?: boolean;
    name?: string;
    secure?: boolean;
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

  export default class SMTPConnection extends EventEmitter {
    constructor(options: SMTPConnectionOptions);
    connect(callback?: (err?: Error | null) => void): void;
    send(
      envelope: Envelope,
      message: Buffer | string,
      callback: (err: Error | null, info?: SendInfo) => void,
    ): void;
    quit(): void;
    close(): void;
  }
}
