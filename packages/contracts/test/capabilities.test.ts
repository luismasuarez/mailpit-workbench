import { describe, expect, it } from 'vitest';
import { isCapabilityReport } from '../src/index';

const report = {
  version: 'v1.34.1',
  mode: 'full' as const,
  compatible: true,
  openapi: {
    expectedHash: '2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309',
    actualHash: '2bfd973f5aa0021a566b178513eda7fe9cf5003308626b8e168000eb74d10309',
    status: 'match' as const,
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

describe('isCapabilityReport', () => {
  it('accepts a complete report', () => {
    expect(isCapabilityReport(report)).toBe(true);
  });

  it('accepts a read-only report with a reason', () => {
    expect(
      isCapabilityReport({
        ...report,
        mode: 'read_only',
        reason: 'contract_drift',
        openapi: { ...report.openapi, actualHash: 'different', status: 'drift' },
      }),
    ).toBe(true);
  });

  it('accepts an unavailable OpenAPI hash', () => {
    expect(
      isCapabilityReport({
        ...report,
        mode: 'read_only',
        reason: 'openapi_unavailable',
        openapi: { expectedHash: report.openapi.expectedHash, status: 'unavailable' },
      }),
    ).toBe(true);
  });

  it('rejects an unknown mode or reason', () => {
    expect(isCapabilityReport({ ...report, mode: 'safe' })).toBe(false);
    expect(isCapabilityReport({ ...report, reason: 'something_else' })).toBe(false);
  });

  it('rejects missing capabilities or malformed openapi', () => {
    expect(isCapabilityReport({ ...report, capabilities: undefined })).toBe(false);
    expect(isCapabilityReport({ ...report, openapi: { status: 'match' } })).toBe(false);
  });

  it('rejects a non-object', () => {
    expect(isCapabilityReport(null)).toBe(false);
    expect(isCapabilityReport('report')).toBe(false);
  });
});
