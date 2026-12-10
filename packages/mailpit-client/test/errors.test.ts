import { describe, expect, it } from 'vitest';
import {
  MailpitError,
  MailpitSmtpError,
  mapHttpError,
  mapNetworkError,
  mapSmtpError,
} from '../src/errors.js';
import { RetryFetchError } from '../src/http.js';
import { smtpError } from './helpers/fake-smtp.js';

describe('Mailpit error mapping', () => {
  it('maps HTTP statuses to internal codes', () => {
    expect(mapHttpError(401, 'getInfo').code).toBe('MAILPIT_UNAUTHORIZED');
    expect(mapHttpError(400, 'setTags', { bodyText: 'Chaos is not enabled' }).code).toBe(
      'MAILPIT_CHAOS_DISABLED',
    );
    expect(mapHttpError(400, 'saCheck', { bodyText: 'SpamAssassin is not enabled' }).code).toBe(
      'MAILPIT_SPAM_DISABLED',
    );
    expect(mapHttpError(400, 'setTags').code).toBe('MAILPIT_REQUEST_INVALID');
    expect(mapHttpError(404, 'getMessage', { messageScoped: true }).code).toBe('MESSAGE_NOT_FOUND');
    expect(mapHttpError(404, 'getPart', { partId: '1.2' }).code).toBe('NOT_FOUND');
    expect(mapHttpError(413, 'htmlCheck').code).toBe('LIMIT_EXCEEDED');
    expect(mapHttpError(429, 'getInfo', { retryAfterMs: 1000 }).code).toBe('MAILPIT_RATE_LIMITED');
    expect(mapHttpError(500, 'getInfo').code).toBe('MAILPIT_UPSTREAM_ERROR');
  });

  it('keeps only safe details in HTTP errors', () => {
    const error = mapHttpError(500, 'getRaw', { bodyText: 'SECRET BODY' });
    expect(error.message).not.toContain('SECRET BODY');
    expect(JSON.stringify(error.toLogObject())).not.toContain('SECRET BODY');
  });

  it('maps network failures to MAILPIT_UNREACHABLE', () => {
    expect(mapNetworkError(new RetryFetchError('timeout', 'timeout'), 'getInfo').code).toBe(
      'MAILPIT_UNREACHABLE',
    );
    expect(mapNetworkError(new RetryFetchError('network', 'network'), 'getInfo').code).toBe(
      'MAILPIT_UNREACHABLE',
    );
    expect(mapNetworkError(new Error('boom'), 'getInfo').code).toBe('MAILPIT_UPSTREAM_ERROR');
    expect(mapNetworkError(new SyntaxError('bad json'), 'getInfo').code).toBe(
      'MAILPIT_UPSTREAM_ERROR',
    );
  });

  it('maps SMTP failures to internal codes', () => {
    expect(mapSmtpError(smtpError('bad login', { code: 'EAUTH' }), 'smtp.sendRaw').code).toBe(
      'MAILPIT_UNAUTHORIZED',
    );
    expect(mapSmtpError(smtpError('refused', { code: 'ECONNECTION' }), 'smtp.sendRaw').code).toBe(
      'MAILPIT_UNREACHABLE',
    );

    const rejected = mapSmtpError(
      smtpError('451 chaos', { responseCode: 451, command: 'MAIL FROM' }),
      'smtp.sendRaw',
    );
    expect(rejected).toBeInstanceOf(MailpitSmtpError);
    expect(rejected.code).toBe('MAILPIT_SMTP_REJECTED');
    expect(rejected.toLogObject()).toMatchObject({ smtpCode: 451 });
  });

  it('never logs details or raw message content', () => {
    const error = new MailpitSmtpError('MAILPIT_SMTP_REJECTED', 'rejected', {
      operation: 'smtp.sendRaw',
      details: { smtpCode: 451, raw: 'SECRET RAW MESSAGE' },
      smtpCode: 451,
    });

    const logged = JSON.stringify(error.toLogObject());
    expect(logged).toContain('MAILPIT_SMTP_REJECTED');
    expect(logged).toContain('451');
    expect(logged).not.toContain('SECRET RAW MESSAGE');
  });

  it('recognizes Mailpit errors across the boundary', () => {
    const error = new MailpitError('INTERNAL_ERROR', 'boom', { operation: 'test' });
    expect(error).toBeInstanceOf(Error);
    expect(error.toLogObject()).toEqual({ code: 'INTERNAL_ERROR', operation: 'test' });
  });
});
