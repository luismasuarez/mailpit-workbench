import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'contracts',
          environment: 'node',
          include: ['packages/contracts/test/**/*.test.ts'],
        },
      },
      {
        test: {
          name: 'mailpit-client',
          environment: 'node',
          include: ['packages/mailpit-client/test/**/*.test.ts'],
          exclude: ['packages/mailpit-client/test/contract/**'],
        },
      },
      {
        test: {
          name: 'contract',
          environment: 'node',
          include: ['packages/mailpit-client/test/contract/**/*.test.ts'],
          testTimeout: 30_000,
          hookTimeout: 30_000,
          fileParallelism: false,
        },
      },
      {
        test: {
          name: 'server',
          environment: 'node',
          include: ['apps/workbench/test/**/*.test.ts'],
          exclude: ['apps/workbench/test/web/**'],
        },
      },
      {
        test: {
          name: 'web',
          environment: 'jsdom',
          include: ['apps/workbench/test/web/**/*.test.ts'],
        },
      },
    ],
  },
});
