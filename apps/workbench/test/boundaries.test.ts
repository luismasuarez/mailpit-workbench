import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

function runBoundaryCheck(target: string) {
  const result = spawnSync(
    'pnpm',
    ['exec', 'depcruise', target, '--config', '.dependency-cruiser.cjs', '--output-type', 'json'],
    { cwd: root, encoding: 'utf8' },
  );

  const report = JSON.parse(result.stdout) as {
    summary: { violations: unknown[] };
  };

  return { result, violations: report.summary.violations.length };
}

describe('module boundaries', () => {
  it('accepts the clean fixture', () => {
    const { result, violations } = runBoundaryCheck(
      'apps/workbench/test/fixtures/boundaries/clean',
    );
    expect(result.status, result.stderr || result.stdout).toBe(0);
    expect(violations).toBe(0);
  }, 60_000);

  it('rejects the violation fixture', () => {
    const { violations } = runBoundaryCheck('apps/workbench/test/fixtures/boundaries/violation');
    expect(violations, 'the violation fixture must fail the boundary check').toBeGreaterThan(0);
  }, 60_000);

  it('rejects a deep import into mailpit-client internals', () => {
    const { violations } = runBoundaryCheck(
      'apps/workbench/test/fixtures/boundaries/mailpit-violation',
    );
    expect(
      violations,
      'apps must import mailpit-client only through its entrypoint',
    ).toBeGreaterThan(0);
  }, 60_000);
});
