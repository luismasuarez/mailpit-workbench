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

  it('prints version and active chaos when Mailpit is ready', () => {
    const status = formatBannerStatus({
      mailpitOk: true,
      version: 'v1.34.1',
      chaosEnabled: true,
    });

    expect(status).toContain('conectado');
    expect(status).toContain('v1.34.1');
    expect(status).toContain('Chaos: activo');
  });

  it('prints an action when Mailpit is down', () => {
    const status = formatBannerStatus({
      mailpitOk: false,
      action: 'Levanta Mailpit con docker compose up -d mailpit',
    });

    expect(status).toContain('sin conexión');
    expect(status).toContain('Levanta Mailpit');
    expect(status).toContain('Chaos: no disponible');
  });
});
