import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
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
        req: { headers: { authorization: 'Bearer auth-secret', cookie: 'session=cookie-secret' } },
      },
      'request',
    );

    await new Promise((resolve) => setImmediate(resolve));
    const output = lines.join('');

    expect(output).toContain('[REDACTED]');
    expect(output).not.toContain('super-secret');
    expect(output).not.toContain('token-secret');
    expect(output).not.toContain('auth-secret');
    expect(output).not.toContain('cookie-secret');
  });
});
