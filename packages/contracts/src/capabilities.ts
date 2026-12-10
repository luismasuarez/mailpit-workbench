export type MailpitOperationMode = 'full' | 'read_only';

export type MailpitCompatibilityReason =
  | 'version_mismatch'
  | 'major_mismatch'
  | 'invalid_version'
  | 'contract_drift'
  | 'openapi_unavailable';

export type MailpitOpenApiStatus = 'match' | 'drift' | 'unavailable';

export interface MailpitOpenApiContract {
  expectedHash: string;
  actualHash?: string;
  status: MailpitOpenApiStatus;
}

export interface MailpitCapabilities {
  relay: boolean;
  spamAssassin: boolean;
  rspamd: boolean;
  chaos: boolean;
  duplicatesIgnored: boolean;
}

export interface CapabilityReport {
  version: string;
  mode: MailpitOperationMode;
  compatible: boolean;
  reason?: MailpitCompatibilityReason;
  openapi: MailpitOpenApiContract;
  capabilities: MailpitCapabilities;
  checkedAt: string;
}

const OPERATION_MODES = ['full', 'read_only'] as const;
const COMPATIBILITY_REASONS = [
  'version_mismatch',
  'major_mismatch',
  'invalid_version',
  'contract_drift',
  'openapi_unavailable',
] as const;
const OPENAPI_STATUSES = ['match', 'drift', 'unavailable'] as const;

export function isMailpitOperationMode(value: unknown): value is MailpitOperationMode {
  return typeof value === 'string' && (OPERATION_MODES as readonly string[]).includes(value);
}

export function isMailpitCompatibilityReason(value: unknown): value is MailpitCompatibilityReason {
  return typeof value === 'string' && (COMPATIBILITY_REASONS as readonly string[]).includes(value);
}

export function isMailpitOpenApiStatus(value: unknown): value is MailpitOpenApiStatus {
  return typeof value === 'string' && (OPENAPI_STATUSES as readonly string[]).includes(value);
}

export function isMailpitCapabilities(value: unknown): value is MailpitCapabilities {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<MailpitCapabilities>;
  return (
    typeof candidate.relay === 'boolean' &&
    typeof candidate.spamAssassin === 'boolean' &&
    typeof candidate.rspamd === 'boolean' &&
    typeof candidate.chaos === 'boolean' &&
    typeof candidate.duplicatesIgnored === 'boolean'
  );
}

export function isCapabilityReport(value: unknown): value is CapabilityReport {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<CapabilityReport>;
  if (
    typeof candidate.version !== 'string' ||
    !isMailpitOperationMode(candidate.mode) ||
    typeof candidate.compatible !== 'boolean' ||
    !isMailpitCapabilities(candidate.capabilities) ||
    typeof candidate.checkedAt !== 'string'
  ) {
    return false;
  }

  if (candidate.reason !== undefined && !isMailpitCompatibilityReason(candidate.reason)) {
    return false;
  }

  const openapi = candidate.openapi;
  if (typeof openapi !== 'object' || openapi === null) {
    return false;
  }

  const contract = openapi as Partial<MailpitOpenApiContract>;
  return (
    typeof contract.expectedHash === 'string' &&
    (contract.actualHash === undefined || typeof contract.actualHash === 'string') &&
    isMailpitOpenApiStatus(contract.status)
  );
}
