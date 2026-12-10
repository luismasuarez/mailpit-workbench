module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'web-no-server',
      severity: 'error',
      from: { path: '^apps/workbench/src/web' },
      to: { path: '^apps/workbench/src/server' },
    },
    {
      name: 'server-no-web',
      severity: 'error',
      from: { path: '^apps/workbench/src/server' },
      to: { path: '^apps/workbench/src/web' },
    },
    {
      name: 'contracts-entrypoint-only',
      severity: 'error',
      from: {
        path: '^(apps|packages)',
        pathNot: '^packages/contracts/src/',
      },
      to: {
        path: '^packages/contracts/src/',
        pathNot: '^packages/contracts/src/index\\.ts$',
      },
    },
    {
      name: 'mailpit-client-entrypoint-only',
      severity: 'error',
      from: { path: '^apps/' },
      to: {
        path: '^packages/mailpit-client/src/',
        pathNot: '^packages/mailpit-client/src/index\\.ts$',
      },
    },
    {
      name: 'web-no-mailpit-client',
      severity: 'error',
      from: { path: '^apps/workbench/src/web' },
      to: { path: '^packages/mailpit-client/' },
    },
    {
      name: 'mailpit-client-no-apps',
      severity: 'error',
      from: { path: '^packages/mailpit-client/' },
      to: { path: '^apps/' },
    },
    {
      name: 'mailpit-client-no-sqlite',
      severity: 'error',
      from: { path: '^packages/mailpit-client/' },
      to: { path: '(^|/)(better-sqlite3|node:sqlite)(/|$)' },
    },
    {
      name: 'no-spikes-imports',
      severity: 'error',
      from: { path: '^(apps|packages)' },
      to: { path: '^spikes/' },
    },
    {
      name: 'fixture-web-to-server',
      severity: 'error',
      from: { path: '^apps/workbench/test/fixtures/boundaries/violation' },
      to: { path: '^apps/workbench/src/server' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: {
      path: '(^|/)(node_modules|dist|coverage|playwright-report|test-results)/',
    },
    tsPreCompilationDeps: true,
    combinedDependencies: true,
  },
};
