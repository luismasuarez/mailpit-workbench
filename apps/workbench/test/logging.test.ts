import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { MailpitError } from '@mpw/mailpit-client';
import { createLogger } from '../src/server/logging';
import { testConfig } from './helpers/config';

describe('logging', () => {
  it('redacts credentials and headers', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk, _encoding, callback) {
        lines.push(String(chunk));
        callback();
      },
    });

    const logger = createLogger(testConfig({ logLevel: 'info' }), stream);
    logger.info(
      {
        password: 'super-secret',
        token: 'token-secret',
        apiPassword: 'api-secret',
        smtpPassword: 'smtp-secret',
        MAILPIT_API_PASSWORD: 'env-api-secret',
        MAILPIT_SMTP_PASSWORD: 'env-smtp-secret',
        req: { headers: { authorization: 'Bearer auth-secret', cookie: 'session=cookie-secret' } },
      },
      'request',
    );

    const error = new MailpitError('MAILPIT_UPSTREAM_ERROR', 'upstream failed', {
      operation: 'getRaw',
      details: { raw: 'SECRET MESSAGE BODY', token: 'detail-token-secret' },
    });
    logger.info(error.toLogObject(), 'mailpit');

    await new Promise((resolve) => setImmediate(resolve));
    const output = lines.join('');

    expect(output).toContain('[REDACTED]');
    expect(output).not.toContain('super-secret');
    expect(output).not.toContain('token-secret');
    expect(output).not.toContain('auth-secret');
    expect(output).not.toContain('cookie-secret');
    expect(output).not.toContain('api-secret');
    expect(output).not.toContain('smtp-secret');
    expect(output).not.toContain('env-api-secret');
    expect(output).not.toContain('env-smtp-secret');
    expect(output).not.toContain('SECRET MESSAGE BODY');
    expect(output).not.toContain('detail-token-secret');
  });
});
