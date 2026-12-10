import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/server/config';

describe('loadConfig', () => {
  it('applies defaults', () => {
    const config = loadConfig({});
    expect(config.host).toBe('127.0.0.1');
    expect(config.port).toBe(8080);
    expect(config.mailpitApi).toBe('http://127.0.0.1:8025');
    expect(config.workbenchDb.endsWith('.workbench/workbench.db')).toBe(true);
    expect(config.publicHttpPort).toBe(8080);
    expect(config.publicSmtpPort).toBe(1025);
  });

  it('derives the database path from the workspace', () => {
    const config = loadConfig({ WORKBENCH_WORKSPACE: '/srv/mpw' });
    expect(config.workbenchDb).toBe('/srv/mpw/.workbench/workbench.db');
  });

  it('uses PORT as the public HTTP port unless explicitly set', () => {
    expect(loadConfig({ PORT: '18082' }).publicHttpPort).toBe(18082);
    expect(loadConfig({ PORT: '18082', MPW_PUBLIC_HTTP_PORT: '18080' }).publicHttpPort).toBe(18080);
  });

  it('rejects an invalid port', () => {
    expect(() => loadConfig({ PORT: '0' })).toThrow(/PORT/);
  });

  it('rejects an invalid Mailpit URL', () => {
    expect(() => loadConfig({ MAILPIT_API: 'mailpit:8025' })).toThrow(/MAILPIT_API/);
  });
});
