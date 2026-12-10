import { describe, expect, it } from 'vitest';
import { isHealthzReport, isReadinessReport } from '../src/index';

const report = {
  status: 'ready' as const,
  checkedAt: '2026-12-10T00:00:00.000Z',
  db: { ok: true },
  mailpit: { ok: true, url: 'http://127.0.0.1:8025', version: 'v1.34.1' },
};

describe('health guards', () => {
  it('accepts a ready report', () => {
    expect(isReadinessReport(report)).toBe(true);
  });

  it('accepts a not-ready report with an action', () => {
    expect(
      isReadinessReport({
        status: 'not_ready',
        checkedAt: '2026-12-10T00:00:00.000Z',
        db: { ok: true },
        mailpit: {
          ok: false,
          url: 'http://127.0.0.1:8025',
          error: 'MAILPIT_UNREACHABLE',
          action: 'Levanta Mailpit',
        },
      }),
    ).toBe(true);
  });

  it('rejects a malformed report', () => {
    expect(isReadinessReport({ status: 'ready' })).toBe(false);
    expect(isReadinessReport({ ...report, db: { ok: 'yes' } })).toBe(false);
  });

  it('accepts a healthz report', () => {
    expect(isHealthzReport({ status: 'ok', uptime: 12 })).toBe(true);
    expect(isHealthzReport({ status: 'ok' })).toBe(false);
  });
});
