import { MailpitClient } from '@mpw/mailpit-client';
import type { Logger } from 'pino';
import { buildApp } from './app.js';
import { formatBannerBase, formatBannerStatus, type BannerStatusInput } from './banner.js';
import { loadConfig } from './config.js';
import { openDatabase, type WorkbenchDatabase } from './db/index.js';
import { runMigrations } from './db/migrate.js';
import { ReadinessProbe } from './health/readiness.js';
import { createLogger } from './logging.js';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function announceStatus(
  logger: Logger,
  readinessProbe: ReadinessProbe,
  timeoutMs = 30_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let report = await readinessProbe.check();

  while (report.status !== 'ready' && Date.now() < deadline) {
    await delay(1000);
    report = await readinessProbe.check();
  }

  const capability = report.mailpit.capability;
  const status: BannerStatusInput = { mailpitOk: report.mailpit.ok };

  if (report.mailpit.version !== undefined) {
    status.version = report.mailpit.version;
  }
  if (capability !== undefined) {
    status.mode = capability.mode;
    status.capabilities = {
      relay: capability.capabilities.relay,
      spamAssassin: capability.capabilities.spamAssassin,
      rspamd: capability.capabilities.rspamd,
      chaos: capability.capabilities.chaos,
    };
  }
  if (report.mailpit.action !== undefined) {
    status.action = report.mailpit.action;
  }

  logger.info(formatBannerStatus(status));

  if ((!report.mailpit.ok || capability?.mode === 'read_only') && report.mailpit.action) {
    logger.warn(report.mailpit.action);
  }
}

async function main(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config);
  let db: WorkbenchDatabase | undefined;

  try {
    db = openDatabase(config.workbenchDb);
    const migrations = runMigrations(db, config.migrationsDir, config.workbenchDb);
    logger.info(
      { applied: migrations.applied, backup: migrations.backupPath !== undefined },
      'Migrations checked',
    );
  } catch (error) {
    logger.error({ err: error }, 'Workbench startup failed while opening the database');
    process.exitCode = 1;
    return;
  }

  const mailpit = new MailpitClient({
    baseUrl: config.mailpitApi,
    ...(config.mailpitApiAuth === undefined ? {} : { auth: config.mailpitApiAuth }),
    timeoutMs: config.mailpitHttpTimeoutMs,
    maxRetries: config.mailpitHttpMaxRetries,
  });
  const readinessProbe = new ReadinessProbe({
    db,
    mailpit,
    mailpitUrl: config.mailpitApi,
  });

  const app = await buildApp({
    config,
    readinessProbe,
    logger,
    mode: config.nodeEnv === 'development' ? 'dev' : 'prod',
  });

  await app.listen({ host: config.host, port: config.port });

  logger.info(
    formatBannerBase({
      httpUrl: `http://127.0.0.1:${config.publicHttpPort}`,
      smtpHost: '127.0.0.1',
      smtpPort: config.publicSmtpPort,
    }),
  );

  void announceStatus(logger, readinessProbe);

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down');
    try {
      await app.close();
    } finally {
      db.close();
    }
  };

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
}

void main().catch((error: unknown) => {
  console.error('Mailpit Workbench failed to start', error);
  process.exitCode = 1;
});
