import path from 'node:path';
import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const configSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    MAILPIT_API: z
      .string()
      .url()
      .refine((value) => /^https?:\/\//i.test(value), 'MAILPIT_API must use http or https')
      .default('http://127.0.0.1:8025'),
    MAILPIT_API_USER: z.string().min(1).optional(),
    MAILPIT_API_PASSWORD: z.string().min(1).optional(),
    MAILPIT_SMTP_HOST: z.string().min(1).default('127.0.0.1'),
    MAILPIT_SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
    MAILPIT_SMTP_USER: z.string().min(1).optional(),
    MAILPIT_SMTP_PASSWORD: z.string().min(1).optional(),
    MAILPIT_SMTP_SECURE: booleanString.default(false),
    MAILPIT_SMTP_REQUIRE_TLS: booleanString.default(false),
    MAILPIT_SMTP_TIMEOUT_MS: z.coerce.number().int().min(100).max(120000).default(10000),
    MAILPIT_HTTP_TIMEOUT_MS: z.coerce.number().int().min(100).max(120000).default(5000),
    MAILPIT_HTTP_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
    WORKBENCH_WORKSPACE: z.string().min(1).default(path.resolve(process.cwd(), '../../workspace')),
    WORKBENCH_DB: z.string().min(1).optional(),
    MIGRATIONS_DIR: z.string().min(1).default(path.resolve(process.cwd(), 'migrations')),
    WEB_DIST_DIR: z.string().min(1).default(path.resolve(process.cwd(), 'dist/web')),
    WORKBENCH_LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    MPW_PUBLIC_HTTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    MPW_PUBLIC_SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  })
  .superRefine((value, ctx) => {
    if ((value.MAILPIT_API_USER === undefined) !== (value.MAILPIT_API_PASSWORD === undefined)) {
      ctx.addIssue({
        code: 'custom',
        message: 'MAILPIT_API_USER and MAILPIT_API_PASSWORD must be set together',
        path: ['MAILPIT_API_USER'],
      });
    }
    if ((value.MAILPIT_SMTP_USER === undefined) !== (value.MAILPIT_SMTP_PASSWORD === undefined)) {
      ctx.addIssue({
        code: 'custom',
        message: 'MAILPIT_SMTP_USER and MAILPIT_SMTP_PASSWORD must be set together',
        path: ['MAILPIT_SMTP_USER'],
      });
    }
    if (value.MAILPIT_SMTP_SECURE && value.MAILPIT_SMTP_REQUIRE_TLS) {
      ctx.addIssue({
        code: 'custom',
        message: 'MAILPIT_SMTP_SECURE and MAILPIT_SMTP_REQUIRE_TLS are mutually exclusive',
        path: ['MAILPIT_SMTP_SECURE'],
      });
    }
  });

export interface MailpitApiAuthConfig {
  username: string;
  password: string;
}

export interface MailpitSmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  requireTls: boolean;
  timeoutMs: number;
  auth?: MailpitApiAuthConfig;
}

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  mailpitApi: string;
  mailpitApiAuth?: MailpitApiAuthConfig;
  mailpitSmtp: MailpitSmtpConfig;
  mailpitHttpTimeoutMs: number;
  mailpitHttpMaxRetries: number;
  workspace: string;
  workbenchDb: string;
  migrationsDir: string;
  webDistDir: string;
  logLevel: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  publicHttpPort: number;
  publicSmtpPort: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = configSchema.safeParse(env);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid Workbench configuration: ${details}`);
  }

  const raw = parsed.data;
  const workspace = path.resolve(raw.WORKBENCH_WORKSPACE);
  const workbenchDb = raw.WORKBENCH_DB
    ? path.resolve(raw.WORKBENCH_DB)
    : path.join(workspace, '.workbench', 'workbench.db');

  const apiAuth =
    raw.MAILPIT_API_USER === undefined || raw.MAILPIT_API_PASSWORD === undefined
      ? undefined
      : { username: raw.MAILPIT_API_USER, password: raw.MAILPIT_API_PASSWORD };
  const smtpAuth =
    raw.MAILPIT_SMTP_USER === undefined || raw.MAILPIT_SMTP_PASSWORD === undefined
      ? undefined
      : { username: raw.MAILPIT_SMTP_USER, password: raw.MAILPIT_SMTP_PASSWORD };

  return {
    nodeEnv: raw.NODE_ENV,
    host: raw.HOST,
    port: raw.PORT,
    mailpitApi: raw.MAILPIT_API.replace(/\/+$/, ''),
    ...(apiAuth === undefined ? {} : { mailpitApiAuth: apiAuth }),
    mailpitSmtp: {
      host: raw.MAILPIT_SMTP_HOST,
      port: raw.MAILPIT_SMTP_PORT,
      secure: raw.MAILPIT_SMTP_SECURE,
      requireTls: raw.MAILPIT_SMTP_REQUIRE_TLS,
      timeoutMs: raw.MAILPIT_SMTP_TIMEOUT_MS,
      ...(smtpAuth === undefined ? {} : { auth: smtpAuth }),
    },
    mailpitHttpTimeoutMs: raw.MAILPIT_HTTP_TIMEOUT_MS,
    mailpitHttpMaxRetries: raw.MAILPIT_HTTP_MAX_RETRIES,
    workspace,
    workbenchDb,
    migrationsDir: path.resolve(raw.MIGRATIONS_DIR),
    webDistDir: path.resolve(raw.WEB_DIST_DIR),
    logLevel: raw.WORKBENCH_LOG_LEVEL,
    publicHttpPort: raw.MPW_PUBLIC_HTTP_PORT ?? raw.PORT,
    publicSmtpPort: raw.MPW_PUBLIC_SMTP_PORT,
  };
}
