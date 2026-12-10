import { describe, expect, it } from 'vitest';
import type { CapabilityReport, ReadinessReport } from '@mpw/contracts';
import { MailpitError } from '@mpw/mailpit-client';
import { buildApp } from '../src/server/app';
import { ReadinessProbe, type CapabilityProbe } from '../src/server/health/readiness';
import { testConfig } from './helpers/config';
import { createTempDatabase } from './helpers/temp-db';

const fullReport: CapabilityReport = {
  version: 'v1.34.1',
  mode: 'full',
  compatible: true,
  openapi: {
    expectedHash: '2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309',
    actualHash: '2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309',
    status: 'match',
  },
  capabilities: {
    relay: false,
    spamAssassin: false,
    rspamd: false,
    chaos: true,
    duplicatesIgnored: false,
  },
  checkedAt: '2026-12-10T00:00:00.000Z',
};

const readOnlyReport: CapabilityReport = {
  ...fullReport,
  mode: 'read_only',
  reason: 'version_mismatch',
  version: 'v1.35.0',
};

const majorReport: CapabilityReport = {
  ...fullReport,
  mode: 'read_only',
  compatible: false,
  reason: 'major_mismatch',
  version: 'v2.0.0',
};

function probeFor(report: CapabilityReport | Error): CapabilityProbe {
  return {
    probeCapabilities: async () => {
      if (report instanceof Error) {
        throw report;
      }
      return report;
    },
  };
}

const readyReport: ReadinessReport = {
  status: 'ready',
  checkedAt: '2026-12-10T00:00:00.000Z',
  db: { ok: true },
  mailpit: {
    ok: true,
    url: 'http://mailpit.test',
    version: 'v1.34.1',
    capability: fullReport,
  },
};

const notReadyReport: ReadinessReport = {
  status: 'not_ready',
  checkedAt: '2026-12-10T00:00:00.000Z',
  db: { ok: true },
  mailpit: {
    ok: false,
    url: 'http://mailpit.test',
    version: 'v2.0.0',
    capability: majorReport,
    error: 'MAILPIT_VERSION_UNSUPPORTED',
    action: 'Mailpit v2.0.0 no es compatible',
  },
};

describe('health routes', () => {
  it('returns health and readiness with capabilities', async () => {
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
    expect(ready.json()).toMatchObject({
      status: 'ready',
      mailpit: { capability: { mode: 'full', capabilities: { chaos: true } } },
    });
    await app.close();
  });

  it('returns 503 with an action when Mailpit is incompatible', async () => {
    const app = await buildApp({
      config: testConfig(),
      readinessProbe: { check: async () => notReadyReport },
      mode: 'test',
    });

    const response = await app.inject({ method: 'GET', url: '/readyz' });
    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({
      status: 'not_ready',
      mailpit: {
        ok: false,
        error: 'MAILPIT_VERSION_UNSUPPORTED',
        action: 'Mailpit v2.0.0 no es compatible',
      },
    });
    await app.close();
  });
});

describe('ReadinessProbe', () => {
  it('reports full capabilities and caches success', async () => {
    const temp = createTempDatabase();
    let now = 0;
    let report: CapabilityReport | Error = fullReport;
    let calls = 0;
    const probe = new ReadinessProbe({
      db: temp.db,
      mailpit: {
        probeCapabilities: async () => {
          calls += 1;
          if (report instanceof Error) {
            throw report;
          }
          return report;
        },
      },
      mailpitUrl: 'http://mailpit.test',
      now: () => now,
      cacheSuccessMs: 5000,
    });

    const first = await probe.check();
    expect(first.status).toBe('ready');
    expect(first.mailpit.capability?.mode).toBe('full');

    report = new MailpitError('MAILPIT_UNREACHABLE', 'offline', { operation: 'probe' });
    now = 1000;
    const cached = await probe.check();
    expect(cached.status).toBe('ready');
    expect(calls).toBe(1);

    now = 6000;
    const stale = await probe.check();
    expect(stale.status).toBe('not_ready');
    expect(stale.mailpit.error).toBe('MAILPIT_UNREACHABLE');
    expect(stale.mailpit.action).toContain('Levanta Mailpit');
    expect(calls).toBe(2);
    temp.cleanup();
  });

  it('keeps an unknown v1.x ready but read-only', async () => {
    const temp = createTempDatabase();
    const probe = new ReadinessProbe({
      db: temp.db,
      mailpit: probeFor(readOnlyReport),
      mailpitUrl: 'http://mailpit.test',
    });

    const report = await probe.check();
    expect(report.status).toBe('ready');
    expect(report.mailpit.ok).toBe(true);
    expect(report.mailpit.capability?.mode).toBe('read_only');
    expect(report.mailpit.action).toContain('solo lectura');
    temp.cleanup();
  });

  it('returns not_ready for a different major', async () => {
    const temp = createTempDatabase();
    const probe = new ReadinessProbe({
      db: temp.db,
      mailpit: probeFor(majorReport),
      mailpitUrl: 'http://mailpit.test',
    });

    const report = await probe.check();
    expect(report.status).toBe('not_ready');
    expect(report.mailpit.ok).toBe(false);
    expect(report.mailpit.error).toBe('MAILPIT_VERSION_UNSUPPORTED');
    expect(report.mailpit.action).toContain('no es compatible');
    temp.cleanup();
  });

  it('maps probe failures to an actionable readiness report', async () => {
    const temp = createTempDatabase();
    const probe = new ReadinessProbe({
      db: temp.db,
      mailpit: probeFor(
        new MailpitError('MAILPIT_UNAUTHORIZED', 'bad credentials', { operation: 'probe' }),
      ),
      mailpitUrl: 'http://mailpit.test',
    });

    const report = await probe.check();
    expect(report.status).toBe('not_ready');
    expect(report.mailpit.error).toBe('MAILPIT_UNAUTHORIZED');
    expect(report.mailpit.action).toContain('MAILPIT_API_USER');
    temp.cleanup();
  });
});
