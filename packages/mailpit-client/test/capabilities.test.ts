import { describe, expect, it } from 'vitest';
import type { MailpitInfo, MailpitWebUi } from '../src/types.js';
import {
  hashOpenApiDocument,
  probeCapabilities,
  type CapabilitySource,
} from '../src/capabilities.js';

const info: MailpitInfo = { Version: 'v1.34.1', Messages: 1, Unread: 0, Tags: {} };
const webui: MailpitWebUi = {
  MessageRelay: { Enabled: false },
  SpamAssassin: false,
  Rspamd: false,
  ChaosEnabled: true,
  DuplicatesIgnored: false,
};

function source(
  overrides: {
    info?: MailpitInfo;
    webui?: MailpitWebUi;
    openapi?: string | Error;
  } = {},
): CapabilitySource {
  return {
    getInfo: async () => overrides.info ?? info,
    getWebUi: async () => overrides.webui ?? webui,
    getOpenApiDocument: async () => {
      if (overrides.openapi instanceof Error) {
        throw overrides.openapi;
      }
      return overrides.openapi ?? 'spec-body';
    },
  };
}

const specHash = hashOpenApiDocument('spec-body');

describe('capability probe', () => {
  it('reports full mode when version and hash match', async () => {
    const report = await probeCapabilities(source(), { expectedHash: specHash, now: () => 0 });

    expect(report).toMatchObject({
      version: 'v1.34.1',
      mode: 'full',
      compatible: true,
      openapi: { status: 'match' },
      capabilities: { relay: false, spamAssassin: false, rspamd: false, chaos: true },
      checkedAt: '1970-01-01T00:00:00.000Z',
    });
    expect(report.reason).toBeUndefined();
  });

  it('drops to read-only on OpenAPI drift', async () => {
    const report = await probeCapabilities(source(), {
      expectedHash: 'different',
      now: () => 0,
    });

    expect(report.mode).toBe('read_only');
    expect(report.compatible).toBe(true);
    expect(report.reason).toBe('contract_drift');
    expect(report.openapi.status).toBe('drift');
  });

  it('drops to read-only when OpenAPI is unavailable', async () => {
    const report = await probeCapabilities(source({ openapi: new Error('offline') }), {
      expectedHash: specHash,
    });

    expect(report.mode).toBe('read_only');
    expect(report.compatible).toBe(true);
    expect(report.reason).toBe('openapi_unavailable');
    expect(report.openapi.status).toBe('unavailable');
  });

  it('keeps an unknown v1.x in read-only but compatible', async () => {
    const report = await probeCapabilities(source({ info: { Version: 'v1.35.0' } }), {
      expectedHash: specHash,
    });

    expect(report.mode).toBe('read_only');
    expect(report.compatible).toBe(true);
    expect(report.reason).toBe('version_mismatch');
  });

  it('marks a different major as incompatible', async () => {
    const report = await probeCapabilities(source({ info: { Version: 'v2.0.0' } }), {
      expectedHash: specHash,
    });

    expect(report.mode).toBe('read_only');
    expect(report.compatible).toBe(false);
    expect(report.reason).toBe('major_mismatch');
  });

  it('normalizes relay and spam capabilities from webui', async () => {
    const report = await probeCapabilities(
      source({
        webui: {
          ...webui,
          MessageRelay: { Enabled: true },
          SpamAssassin: true,
          Rspamd: false,
          ChaosEnabled: false,
        },
      }),
      { expectedHash: specHash },
    );

    expect(report.capabilities).toMatchObject({
      relay: true,
      spamAssassin: true,
      rspamd: false,
      chaos: false,
    });
  });

  it('propagates info failures', async () => {
    const failing: CapabilitySource = {
      getInfo: async () => {
        throw new Error('offline');
      },
      getWebUi: async () => webui,
      getOpenApiDocument: async () => 'spec-body',
    };

    await expect(probeCapabilities(failing)).rejects.toMatchObject({
      code: 'MAILPIT_UPSTREAM_ERROR',
    });
  });
});
