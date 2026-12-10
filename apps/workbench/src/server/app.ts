import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import type { Logger } from 'pino';
import type { AppConfig } from './config.js';
import { registerDevVite } from './dev-vite.js';
import { registerErrorHandler, registerNotFoundHandler } from './errors.js';
import { healthRoutes, type ReadinessChecker } from './health/routes.js';
import { registerStatic } from './static.js';

export type AppMode = 'dev' | 'prod' | 'test';

export interface BuildAppOptions {
  config: AppConfig;
  readinessProbe: ReadinessChecker;
  logger?: Logger;
  mode?: AppMode;
}

export async function buildApp(options: BuildAppOptions): Promise<FastifyInstance> {
  const app = options.logger
    ? Fastify({ loggerInstance: options.logger as FastifyBaseLogger })
    : Fastify({ logger: false });

  registerErrorHandler(app, options.config);

  await app.register(healthRoutes, {
    readinessProbe: options.readinessProbe,
  });

  const mode = options.mode ?? 'test';
  if (mode === 'prod') {
    await registerStatic(app, options.config);
  } else if (mode === 'dev') {
    await registerDevVite(app);
  } else {
    registerNotFoundHandler(app);
  }

  return app;
}
