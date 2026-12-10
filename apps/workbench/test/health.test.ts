import { describe, expect, it } from 'vitest';
import type { ReadinessReport } from '@mpw/contracts';
import { buildApp } from '../src/server/app';
import { probeChaos, ReadinessProbe } from '../src/server/health/readiness';
import { testConfig } from './helpers/config';
import { createTempDatabase } from './helpers/temp-db';

const readyReport: ReadinessReport = {
  status: 'ready',
  checkedAt: '2026-12-10T00:00:00.000Z',
  db: { ok: true },
  mailpit: { ok: true, url: 'http://mailpit.test', version: 'v1.34.1' },
};

const notReadyReport: ReadinessReport = {
  status: 'not_ready',
  checkedAt: '2026-12-10T00:00:00.000Z',
  db: { ok: true },
  mailpit: {
    ok: false,
    url: 'http://mailpit.test',
    error: 'MAILPIT_UNREACHABLE',
    action: 'Levanta Mailpit',
  },
};

function fakeFetch(options: { readyStatus?: number; fail?: boolean; chaos?: boolean } = {}) {
  return (async (input: string | URL | Request) => {
    if (options.fail) {
      throw new Error('offline');
    }

    const url = String(input);

    if (url.endsWith('/readyz')) {
      return new Response('', { status: options.readyStatus ?? 200 });
    }

    if (url.endsWith('/api/v1/info')) {
      return new Response(JSON.stringify({ Version: 'v1.34.1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (url.endsWith('/api/v1/webui')) {
      return new Response(JSON.stringify({ ChaosEnabled: options.chaos ?? true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    return new Response('', { status: 404 });
  }) as unknown as typeof fetch;
}

describe('health routes', () => {
  it('returns health and readiness', async () => {
    const app = await buildApp({
      config: testConfig(),
      readinessProbe: { check: async () => readyReport },
      mode: 'test',
    });

    const health = await app.inject({ method: 'GET', url: '/healthz' });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toMatchObject({ status: 'ok' });

    const ready = await app.inject({ method: 'GET', url: '/readyz' });
    expect(ready.statusCode).toBe(200);
    expect(ready.json()).toMatchObject({ status: 'ready' });
    await app.close();
  });

  it('returns 503 with an action when Mailpit is down', async () => {
    const app = await buildApp({
      config: testConfig(),
      readinessProbe: { check: async () => notReadyReport },
      mode: 'test',
    });

    const response = await app.inject({ method: 'GET', url: '/readyz' });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({
      status: 'not_ready',
      mailpit: { ok: false, action: 'Levanta Mailpit' },
    });
    await app.close();
  });
});

describe('ReadinessProbe', () => {
  it('reports Mailpit version and caches success', async () => {
    const temp = createTempDatabase();
    let now = 0;
    let fail = false;
    const probe = new ReadinessProbe({
      db: temp.db,
      mailpitApi: 'http://mailpit.test',
      fetchImpl: fakeFetch({
        get fail() {
          return fail;
        },
      }),
      now: () => now,
      cacheSuccessMs: 5000,
    });

    const first = await probe.check();
    expect(first.status).toBe('ready');
    expect(first.mailpit.version).toBe('v1.34.1');

    fail = true;
    now = 1000;
    const cached = await probe.check();
    expect(cached.status).toBe('ready');

    now = 6000;
    const stale = await probe.check();
    expect(stale.status).toBe('not_ready');
    expect(stale.mailpit.error).toBe('MAILPIT_UNREACHABLE');
    temp.cleanup();
  });

  it('reads chaos capability', async () => {
    await expect(probeChaos('http://mailpit.test', fakeFetch({ chaos: true }))).resolves.toBe(true);
    await expect(probeChaos('http://mailpit.test', fakeFetch({ chaos: false }))).resolves.toBe(
      false,
    );
  });
});
