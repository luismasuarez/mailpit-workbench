import path from 'node:path';
import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  MAILPIT_API: z
    .string()
    .url()
    .refine((value) => /^https?:\/\//i.test(value), 'MAILPIT_API must use http or https')
    .default('http://127.0.0.1:8025'),
  WORKBENCH_WORKSPACE: z.string().min(1).default(path.resolve(process.cwd(), '../../workspace')),
  WORKBENCH_DB: z.string().min(1).optional(),
  MIGRATIONS_DIR: z.string().min(1).default(path.resolve(process.cwd(), 'migrations')),
  WEB_DIST_DIR: z.string().min(1).default(path.resolve(process.cwd(), 'dist/web')),
  WORKBENCH_LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  MPW_PUBLIC_HTTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  MPW_PUBLIC_SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
});

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  mailpitApi: string;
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

  return {
    nodeEnv: raw.NODE_ENV,
    host: raw.HOST,
    port: raw.PORT,
    mailpitApi: raw.MAILPIT_API.replace(/\/+$/, ''),
    workspace,
    workbenchDb,
    migrationsDir: path.resolve(raw.MIGRATIONS_DIR),
    webDistDir: path.resolve(raw.WEB_DIST_DIR),
    logLevel: raw.WORKBENCH_LOG_LEVEL,
    publicHttpPort: raw.MPW_PUBLIC_HTTP_PORT ?? raw.PORT,
    publicSmtpPort: raw.MPW_PUBLIC_SMTP_PORT,
  };
}
