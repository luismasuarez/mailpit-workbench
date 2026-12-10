import { describe, expect, it } from 'vitest';
import type { ReadinessReport } from '@mpw/contracts';
import { buildApp } from '../src/server/app';
import { testConfig } from './helpers/config';

const ready: ReadinessReport = {
  status: 'ready',
  checkedAt: '2026-12-10T00:00:00.000Z',
  db: { ok: true },
  mailpit: { ok: true, url: 'http://mailpit.test' },
};

describe('route tree', () => {
  it('only exposes health routes in S1', async () => {
    const app = await buildApp({
      config: testConfig(),
      readinessProbe: { check: async () => ready },
      mode: 'test',
    });

    await app.ready();
    const routes = app.printRoutes();

    expect(app.hasRoute({ method: 'GET', url: '/healthz' })).toBe(true);
    expect(app.hasRoute({ method: 'GET', url: '/readyz' })).toBe(true);
    expect(routes).not.toMatch(/\/api\//);
    await app.close();
  });

  it('returns a JSON 404 for unknown API paths', async () => {
    const app = await buildApp({
      config: testConfig(),
      readinessProbe: { check: async () => ready },
      mode: 'test',
    });

    const response = await app.inject({ method: 'POST', url: '/api/v1/projects' });
    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toContain('application/json');
    await app.close();
  });
});
