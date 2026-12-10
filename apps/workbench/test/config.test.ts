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
    expect(config.mailpitApiAuth).toBeUndefined();
    expect(config.mailpitSmtp).toMatchObject({
      host: '127.0.0.1',
      port: 1025,
      secure: false,
      requireTls: false,
      timeoutMs: 10000,
    });
    expect(config.mailpitSmtp.auth).toBeUndefined();
    expect(config.mailpitHttpTimeoutMs).toBe(5000);
    expect(config.mailpitHttpMaxRetries).toBe(2);
  });

  it('requires API and SMTP credentials in pairs', () => {
    expect(() => loadConfig({ MAILPIT_API_USER: 'user' })).toThrow(/MAILPIT_API_USER/);
    expect(() => loadConfig({ MAILPIT_SMTP_PASSWORD: 'secret' })).toThrow(/MAILPIT_SMTP_USER/);

    const config = loadConfig({
      MAILPIT_API_USER: 'api-user',
      MAILPIT_API_PASSWORD: 'api-pass',
      MAILPIT_SMTP_USER: 'smtp-user',
      MAILPIT_SMTP_PASSWORD: 'smtp-pass',
    });
    expect(config.mailpitApiAuth).toEqual({ username: 'api-user', password: 'api-pass' });
    expect(config.mailpitSmtp.auth).toEqual({ username: 'smtp-user', password: 'smtp-pass' });
  });

  it('parses SMTP booleans and rejects incompatible TLS modes', () => {
    expect(loadConfig({ MAILPIT_SMTP_SECURE: 'true' }).mailpitSmtp.secure).toBe(true);
    expect(loadConfig({ MAILPIT_SMTP_SECURE: '0' }).mailpitSmtp.secure).toBe(false);
    expect(loadConfig({ MAILPIT_SMTP_REQUIRE_TLS: '1' }).mailpitSmtp.requireTls).toBe(true);
    expect(() =>
      loadConfig({ MAILPIT_SMTP_SECURE: 'true', MAILPIT_SMTP_REQUIRE_TLS: 'true' }),
    ).toThrow(/mutually exclusive/);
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
