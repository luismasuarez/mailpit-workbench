import { createHash } from 'node:crypto';
import type {
  CapabilityReport,
  MailpitCapabilities,
  MailpitCompatibilityReason,
  MailpitOpenApiContract,
} from '@mpw/contracts';
import {
  MAILPIT_OPENAPI_SHA256,
  MAILPIT_PROBE_TIMEOUT_MS,
  MAILPIT_TARGET_VERSION,
} from './constants.js';
import { MailpitError, isMailpitError } from './errors.js';
import type { CallOptions } from './http.js';
import type { MailpitInfo, MailpitWebUi } from './types.js';
import {
  classifyMailpitVersion,
  type VersionCompatibility,
  type VersionCompatibilityReason,
} from './version.js';

export interface CapabilitySource {
  getInfo(options?: CallOptions): Promise<MailpitInfo>;
  getWebUi(options?: CallOptions): Promise<MailpitWebUi>;
  getOpenApiDocument(options?: CallOptions): Promise<string>;
}

export interface ProbeOptions {
  now?: () => number;
  expectedHash?: string;
  targetVersion?: string;
}

export function hashOpenApiDocument(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function normalizeCapabilities(webui: MailpitWebUi): MailpitCapabilities {
  return {
    relay: webui.MessageRelay?.Enabled === true,
    spamAssassin: webui.SpamAssassin === true,
    rspamd: webui.Rspamd === true,
    chaos: webui.ChaosEnabled === true,
    duplicatesIgnored: webui.DuplicatesIgnored === true,
  };
}

function buildOpenApiContract(
  result: PromiseSettledResult<string>,
  expectedHash: string,
): MailpitOpenApiContract {
  if (result.status === 'rejected') {
    return { expectedHash, status: 'unavailable' };
  }

  const actualHash = hashOpenApiDocument(result.value);
  return {
    expectedHash,
    actualHash,
    status: actualHash === expectedHash ? 'match' : 'drift',
  };
}

interface CombinedCompatibility {
  mode: 'full' | 'read_only';
  compatible: boolean;
  reason?: MailpitCompatibilityReason;
}

function combineCompatibility(
  version: VersionCompatibility,
  openapi: MailpitOpenApiContract,
): CombinedCompatibility {
  if (version.mode === 'full') {
    if (openapi.status === 'match') {
      return { mode: 'full', compatible: true };
    }

    return {
      mode: 'read_only',
      compatible: true,
      reason: openapi.status === 'drift' ? 'contract_drift' : 'openapi_unavailable',
    };
  }

  const reason: MailpitCompatibilityReason | undefined =
    version.reason === undefined ? undefined : (version.reason as VersionCompatibilityReason);

  return {
    mode: 'read_only',
    compatible: version.compatible,
    ...(reason === undefined ? {} : { reason }),
  };
}

function asMailpitError(error: unknown, operation: string): MailpitError {
  if (isMailpitError(error)) {
    return error;
  }

  return new MailpitError('MAILPIT_UPSTREAM_ERROR', 'Mailpit capability probe failed', {
    operation,
    cause: error,
  });
}

export async function probeCapabilities(
  source: CapabilitySource,
  options: ProbeOptions = {},
): Promise<CapabilityReport> {
  const probeOptions: CallOptions = {
    timeoutMs: MAILPIT_PROBE_TIMEOUT_MS,
    maxRetries: 0,
  };

  const [infoResult, webuiResult, openapiResult] = await Promise.allSettled([
    source.getInfo(probeOptions),
    source.getWebUi(probeOptions),
    source.getOpenApiDocument(probeOptions),
  ]);

  if (infoResult.status === 'rejected') {
    throw asMailpitError(infoResult.reason, 'probe.capabilities.info');
  }
  if (webuiResult.status === 'rejected') {
    throw asMailpitError(webuiResult.reason, 'probe.capabilities.webui');
  }

  const info = infoResult.value;
  const webui = webuiResult.value;
  const version = typeof info.Version === 'string' ? info.Version.trim() : '';
  const versionCompatibility = classifyMailpitVersion(
    version,
    options.targetVersion ?? MAILPIT_TARGET_VERSION,
  );
  const expectedHash = options.expectedHash ?? MAILPIT_OPENAPI_SHA256;
  const openapi = buildOpenApiContract(openapiResult, expectedHash);
  const combined = combineCompatibility(versionCompatibility, openapi);
  const now = options.now ?? Date.now;

  const report: CapabilityReport = {
    version: version.length > 0 ? version : 'unknown',
    mode: combined.mode,
    compatible: combined.compatible,
    openapi,
    capabilities: normalizeCapabilities(webui),
    checkedAt: new Date(now()).toISOString(),
  };

  if (combined.reason !== undefined) {
    report.reason = combined.reason;
  }

  return report;
}
