import { describe, expect, it } from 'vitest';
import { classifyMailpitVersion, normalizeVersion, parseMailpitVersion } from '../src/version.js';

describe('Mailpit version policy', () => {
  it('parses the Mailpit version format', () => {
    expect(parseMailpitVersion('v1.34.1')).toMatchObject({ major: 1, minor: 34, patch: 1 });
    expect(parseMailpitVersion('1.34.1')).toMatchObject({ major: 1, minor: 34, patch: 1 });
    expect(parseMailpitVersion('v1.35.0-rc.1')).toMatchObject({ major: 1, minor: 35, patch: 0 });
    expect(parseMailpitVersion('latest')).toBeUndefined();
    expect(parseMailpitVersion('')).toBeUndefined();
  });

  it('normalizes the leading v', () => {
    expect(normalizeVersion('1.34.1')).toBe('v1.34.1');
    expect(normalizeVersion('v1.34.1')).toBe('v1.34.1');
  });

  it('accepts the pinned version as full', () => {
    expect(classifyMailpitVersion('v1.34.1')).toEqual({ mode: 'full', compatible: true });
  });

  it('keeps an unknown v1.x in read-only but compatible', () => {
    expect(classifyMailpitVersion('v1.35.0')).toEqual({
      mode: 'read_only',
      compatible: true,
      reason: 'version_mismatch',
    });
  });

  it('marks a different major as incompatible read-only', () => {
    expect(classifyMailpitVersion('v2.0.0')).toEqual({
      mode: 'read_only',
      compatible: false,
      reason: 'major_mismatch',
    });
  });

  it('marks an unparseable version as incompatible read-only', () => {
    expect(classifyMailpitVersion('latest')).toEqual({
      mode: 'read_only',
      compatible: false,
      reason: 'invalid_version',
    });
  });
});
