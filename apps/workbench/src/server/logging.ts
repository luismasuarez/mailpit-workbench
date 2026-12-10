import pino, { type DestinationStream, type Logger } from 'pino';
import type { AppConfig } from './config.js';

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  'password',
  'token',
  'apiPassword',
  'smtpPassword',
  'MAILPIT_API_PASSWORD',
  'MAILPIT_SMTP_PASSWORD',
  '*.password',
  '*.token',
  '*.apiPassword',
  '*.smtpPassword',
  '*.MAILPIT_API_PASSWORD',
  '*.MAILPIT_SMTP_PASSWORD',
];

export function createLogger(config: AppConfig, destination?: DestinationStream): Logger {
  const baseOptions = {
    level: config.logLevel,
    redact: {
      paths: REDACT_PATHS,
      censor: '[REDACTED]',
    },
  };

  if (destination) {
    return pino(baseOptions, destination);
  }

  if (config.nodeEnv === 'development') {
    return pino({
      ...baseOptions,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:HH:MM:ss.l',
          ignore: 'pid,hostname',
        },
      },
    });
  }

  return pino(baseOptions);
}

export { REDACT_PATHS };
