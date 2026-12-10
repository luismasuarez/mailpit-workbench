import { describe, expect, it } from 'vitest';
import { formatBannerBase, formatBannerStatus } from '../src/server/banner';

describe('banner', () => {
  it('always prints the web URL and SMTP address', () => {
    const banner = formatBannerBase({
      httpUrl: 'http://127.0.0.1:18080',
      smtpHost: '127.0.0.1',
      smtpPort: 11025,
    });

    expect(banner).toContain('http://127.0.0.1:18080');
    expect(banner).toContain('SMTP: 127.0.0.1:11025');
  });

  it('prints version, mode and capabilities when Mailpit is ready', () => {
    const status = formatBannerStatus({
      mailpitOk: true,
      version: 'v1.34.1',
      mode: 'full',
      capabilities: { relay: false, spamAssassin: false, rspamd: false, chaos: true },
    });

    expect(status).toContain('conectado');
    expect(status).toContain('v1.34.1');
    expect(status).toContain('modo completo');
    expect(status).toContain('relay off');
    expect(status).toContain('spam off');
    expect(status).toContain('chaos on');
  });

  it('prints read-only mode and the remediation action', () => {
    const status = formatBannerStatus({
      mailpitOk: true,
      version: 'v1.35.0',
      mode: 'read_only',
      capabilities: { relay: false, spamAssassin: false, rspamd: false, chaos: false },
      action: 'Actualiza el target o fija v1.34.1',
    });

    expect(status).toContain('modo lectura');
    expect(status).toContain('Acción: Actualiza el target');
  });

  it('prints an action when Mailpit is down', () => {
    const status = formatBannerStatus({
      mailpitOk: false,
      action: 'Levanta Mailpit con docker compose up -d mailpit',
    });

    expect(status).toContain('sin conexión');
    expect(status).toContain('Levanta Mailpit');
    expect(status).toContain('Capacidades: no disponibles');
  });
});
