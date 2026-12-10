import { describe, expect, it } from 'vitest';
import type { ReadinessReport } from '@mpw/contracts';
import { MailpitError } from '@mpw/mailpit-client';
import { buildApp } from '../src/server/app';
import { testConfig } from './helpers/config';

const ready: ReadinessReport = {
  status: 'ready',
  checkedAt: '2026-12-10T00:00:00.000Z',
  db: { ok: true },
  mailpit: { ok: true, url: 'http://mailpit.test' },
};

async function createApp() {
  return buildApp({
    config: testConfig(),
    readinessProbe: { check: async () => ready },
    mode: 'test',
  });
}

describe('error envelope', () => {
  it('returns NOT_FOUND with a request id for unknown API routes', async () => {
    const app = await createApp();
    const response = await app.inject({ method: 'GET', url: '/api/nope' });

    expect(response.statusCode).toBe(404);
    expect(response.headers['x-request-id']).toBeDefined();
    expect(response.json()).toMatchObject({
      error: {
        code: 'NOT_FOUND',
        requestId: response.headers['x-request-id'],
      },
    });
    await app.close();
  });

  it('echoes a client request id', async () => {
    const app = await createApp();
    const response = await app.inject({
      method: 'GET',
      url: '/api/nope',
      headers: { 'x-request-id': 'req-client-1' },
    });

    expect(response.headers['x-request-id']).toBe('req-client-1');
    expect(response.json()).toMatchObject({ error: { requestId: 'req-client-1' } });
    await app.close();
  });

  it('maps Mailpit errors to the envelope without leaking the cause', async () => {
    const app = await createApp();
    app.get('/mailpit-boom', async () => {
      throw new MailpitError('MAILPIT_UPSTREAM_ERROR', 'Mailpit failed', {
        operation: 'getRaw',
        details: { status: 500 },
        cause: new Error('SECRET MESSAGE BODY'),
      });
    });

    const response = await app.inject({ method: 'GET', url: '/mailpit-boom' });
    expect(response.statusCode).toBe(502);
    expect(response.json()).toMatchObject({
      error: { code: 'MAILPIT_UPSTREAM_ERROR', message: 'Mailpit failed' },
    });
    expect(response.body).not.toContain('SECRET MESSAGE BODY');
    await app.close();
  });

  it('returns INTERNAL_ERROR without leaking the message', async () => {
    const app = await createApp();
    app.get('/boom', async () => {
      throw new Error('database password leaked');
    });

    const response = await app.inject({ method: 'GET', url: '/boom' });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
    expect(response.body).not.toContain('database password leaked');
    await app.close();
  });
});
