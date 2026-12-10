import { describe, expect, it } from 'vitest';
import { MailpitSmtpClient } from '../src/smtp-client.js';
import { FakeSmtpConnection, smtpError } from './helpers/fake-smtp.js';

const raw = 'From: a@example.test\r\nTo: b@example.test\r\n\r\nbody\r\n';

describe('MailpitSmtpClient', () => {
  it('sends raw MIME once and returns the server result', async () => {
    const connection = new FakeSmtpConnection({
      sendInfo: { accepted: ['b@example.test'], rejected: [], response: '250 OK' },
    });
    const client = new MailpitSmtpClient({
      host: '127.0.0.1',
      port: 1025,
      createConnection: () => connection,
    });

    const result = await client.sendRaw({ from: 'a@example.test', to: ['b@example.test'], raw });

    expect(result).toEqual({ accepted: ['b@example.test'], rejected: [], response: '250 OK' });
    expect(connection.connects).toBe(1);
    expect(connection.sends).toBe(1);
    expect(connection.quits).toBe(1);
    expect(connection.lastEnvelope?.size).toBe(Buffer.byteLength(raw));
  });

  it('does not open a connection when the writable guard fails', async () => {
    let created = 0;
    const client = new MailpitSmtpClient({
      host: '127.0.0.1',
      port: 1025,
      beforeSend: () => {
        throw new Error('read only');
      },
      createConnection: () => {
        created += 1;
        return new FakeSmtpConnection();
      },
    });

    await expect(
      client.sendRaw({ from: 'a@example.test', to: ['b@example.test'], raw }),
    ).rejects.toThrow('read only');
    expect(created).toBe(0);
  });

  it('maps connection and auth failures', async () => {
    const connection = new FakeSmtpConnection({
      connectError: smtpError('offline', { code: 'ECONNECTION' }),
    });
    const client = new MailpitSmtpClient({
      host: '127.0.0.1',
      port: 1025,
      createConnection: () => connection,
    });

    await expect(
      client.sendRaw({ from: 'a@example.test', to: ['b@example.test'], raw }),
    ).rejects.toMatchObject({ code: 'MAILPIT_UNREACHABLE' });

    const authConnection = new FakeSmtpConnection({
      loginError: smtpError('bad login', { code: 'EAUTH' }),
    });
    const authClient = new MailpitSmtpClient({
      host: '127.0.0.1',
      port: 1025,
      auth: { username: 'user', password: 'pass' },
      createConnection: () => authConnection,
    });

    await expect(
      authClient.sendRaw({ from: 'a@example.test', to: ['b@example.test'], raw }),
    ).rejects.toMatchObject({ code: 'MAILPIT_UNAUTHORIZED' });
    expect(authConnection.logins).toBe(1);
  });

  it('maps a 451 chaos rejection without retrying', async () => {
    const connection = new FakeSmtpConnection({
      sendError: smtpError('chaos', { responseCode: 451, command: 'MAIL FROM' }),
    });
    const client = new MailpitSmtpClient({
      host: '127.0.0.1',
      port: 1025,
      createConnection: () => connection,
    });

    await expect(
      client.sendRaw({ from: 'a@example.test', to: ['b@example.test'], raw }),
    ).rejects.toMatchObject({ code: 'MAILPIT_SMTP_REJECTED', smtpCode: 451 });
    expect(connection.sends).toBe(1);
    expect(connection.connects).toBe(1);
  });

  it('rejects invalid envelopes before connecting', async () => {
    let created = 0;
    const client = new MailpitSmtpClient({
      host: '127.0.0.1',
      port: 1025,
      createConnection: () => {
        created += 1;
        return new FakeSmtpConnection();
      },
    });

    await expect(client.sendRaw({ from: 'a@example.test', to: [], raw })).rejects.toMatchObject({
      code: 'MAILPIT_REQUEST_INVALID',
    });
    await expect(
      client.sendRaw({ from: 'a@example.test', to: ['bad\r\nrcpt'], raw }),
    ).rejects.toMatchObject({ code: 'MAILPIT_REQUEST_INVALID' });
    expect(created).toBe(0);
  });
});
