import type { FastifyPluginAsync } from 'fastify';
import type { HealthzReport, ReadinessReport } from '@mpw/contracts';

export interface ReadinessChecker {
  check(): Promise<ReadinessReport>;
}

export interface HealthRoutesOptions {
  readinessProbe: ReadinessChecker;
}

export const healthRoutes: FastifyPluginAsync<HealthRoutesOptions> = async (app, options) => {
  app.get('/healthz', async (): Promise<HealthzReport> => ({
    status: 'ok',
    uptime: Number(process.uptime().toFixed(3)),
  }));

  app.get('/readyz', async (_request, reply) => {
    const report = await options.readinessProbe.check();
    return reply.code(report.status === 'ready' ? 200 : 503).send(report);
  });
};
