import { loadConfig, type AppConfig } from '../../src/server/config';

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const config = loadConfig({
    NODE_ENV: 'test',
    WORKBENCH_WORKSPACE: '/tmp/mpw-test-workspace',
  });

  return { ...config, ...overrides };
}
