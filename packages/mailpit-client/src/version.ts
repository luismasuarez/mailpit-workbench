import { MAILPIT_TARGET_VERSION } from './constants.js';

export type VersionCompatibilityReason = 'version_mismatch' | 'major_mismatch' | 'invalid_version';

export interface ParsedMailpitVersion {
  major: number;
  minor: number;
  patch: number;
  raw: string;
}

export interface VersionCompatibility {
  mode: 'full' | 'read_only';
  compatible: boolean;
  reason?: VersionCompatibilityReason;
}

const VERSION_PATTERN = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/;

export function parseMailpitVersion(value: string): ParsedMailpitVersion | undefined {
  const match = VERSION_PATTERN.exec(value.trim());
  if (match === null) {
    return undefined;
  }

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (![major, minor, patch].every(Number.isInteger)) {
    return undefined;
  }

  return { major, minor, patch, raw: value.trim() };
}

export function normalizeVersion(value: string): string {
  return value.trim().replace(/^v?/, 'v');
}

export function classifyMailpitVersion(
  value: string,
  targetVersion = MAILPIT_TARGET_VERSION,
): VersionCompatibility {
  const parsed = parseMailpitVersion(value);
  if (parsed === undefined) {
    return { mode: 'read_only', compatible: false, reason: 'invalid_version' };
  }

  if (parsed.major !== 1) {
    return { mode: 'read_only', compatible: false, reason: 'major_mismatch' };
  }

  if (normalizeVersion(value) !== normalizeVersion(targetVersion)) {
    return { mode: 'read_only', compatible: true, reason: 'version_mismatch' };
  }

  return { mode: 'full', compatible: true };
}
