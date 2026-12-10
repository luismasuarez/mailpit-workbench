import { describe, expect, it } from 'vitest';
import { MailpitClient } from '../src/client.js';
import { hashOpenApiDocument } from '../src/capabilities.js';
import { createFakeFetch, json, text, type FetchStep } from './helpers/fake-fetch.js';

const SPEC = 'spec-body';
const SPEC_HASH = hashOpenApiDocument(SPEC);

const webui = {
  MessageRelay: { Enabled: false },
  SpamAssassin: false,
  Rspamd: false,
  ChaosEnabled: true,
  DuplicatesIgnored: false,
};

function probeSteps(
  overrides: { version?: string; webui?: typeof webui; spec?: string } = {},
): FetchStep[] {
  return [
    json({ Version: overrides.version ?? 'v1.34.1' }),
    json(overrides.webui ?? webui),
    text(overrides.spec ?? SPEC),
  ];
}

function createClient(
  steps: FetchStep[],
  options: Partial<ConstructorParameters<typeof MailpitClient>[0]> = {},
) {
  const fake = createFakeFetch(steps);
  const client = new MailpitClient({
    baseUrl: 'http://mailpit.test',
    fetch: fake.fetch,
    expectedOpenApiHash: SPEC_HASH,
    sleep: async () => undefined,
    ...options,
  });
  return { client, fake };
}

describe('MailpitClient', () => {
  it('sends Basic auth when configured', async () => {
    const { client, fake } = createClient([json({ Version: 'v1.34.1' })], {
      auth: { username: 'user', password: 'pass' },
    });

    await client.getInfo();
    expect(fake.calls[0]?.headers.get('authorization')).toBe(
      'Basic ' + Buffer.from('user:pass').toString('base64'),
    );
  });

  it('lists messages with validated pagination', async () => {
    const { client, fake } = createClient([
      json({ messages: [], messages_count: 0, start: 10, total: 0, unread: 0, tags: [] }),
    ]);

    await client.listMessages({ start: 10, limit: 5 });
    const url = new URL(fake.calls[0]?.url ?? '');
    expect(url.pathname).toBe('/api/v1/messages');
    expect(url.searchParams.get('start')).toBe('10');
    expect(url.searchParams.get('limit')).toBe('5');
  });

  it('serializes search strings and tz', async () => {
    const { client, fake } = createClient([
      json({ messages: [], messages_count: 0, start: 0, total: 0, unread: 0, tags: [] }),
    ]);

    await client.searchMessages({ query: 'tag:wb.test', limit: 25, tz: 'UTC' });
    const url = new URL(fake.calls[0]?.url ?? '');
    expect(url.pathname).toBe('/api/v1/search');
    expect(url.searchParams.get('query')).toBe('tag:wb.test');
    expect(url.searchParams.get('limit')).toBe('25');
    expect(url.searchParams.get('tz')).toBe('UTC');
  });

  it('reads raw as text and parts as binary', async () => {
    const { client, fake } = createClient([
      text('raw message'),
      new Response(new Uint8Array([1, 2, 3]), {
        headers: {
          'content-type': 'application/pdf',
          'content-disposition': 'attachment; filename="x.pdf"',
        },
      }),
    ]);

    await expect(client.getRaw('id')).resolves.toBe('raw message');
    const part = await client.getPart('id', '1.2');
    expect([...part.data]).toEqual([1, 2, 3]);
    expect(part.contentType).toBe('application/pdf');
    expect(part.contentDisposition).toContain('x.pdf');
    expect(fake.calls[1]?.url).toContain('/part/1.2');
  });

  it('rejects invalid local input without touching the network', async () => {
    const { client, fake } = createClient([]);

    await expect(client.deleteMessages([])).rejects.toMatchObject({
      code: 'MAILPIT_REQUEST_INVALID',
    });
    await expect(client.deleteBySearch('  ')).rejects.toMatchObject({
      code: 'MAILPIT_REQUEST_INVALID',
    });
    await expect(client.setReadStatus({ read: true })).rejects.toMatchObject({
      code: 'MAILPIT_REQUEST_INVALID',
    });
    await expect(
      client.setTags(
        ['id'],
        Array.from({ length: 101 }, (_value, index) => 'tag' + index),
      ),
    ).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED' });
    await expect(client.setTags(['id'], ['bad:tag'])).rejects.toMatchObject({
      code: 'MAILPIT_REQUEST_INVALID',
    });
    expect(fake.calls).toHaveLength(0);
  });

  it.each(['v1.35.0', 'v2.0.0'])(
    'blocks destructive operations in read-only mode for %s',
    async (version) => {
      const { client, fake } = createClient([...probeSteps({ version })]);

      await expect(client.deleteMessages(['id'])).rejects.toMatchObject({
        code: 'MAILPIT_VERSION_UNSUPPORTED',
      });
      await expect(client.deleteTag('wb.project.demo')).rejects.toMatchObject({
        code: 'MAILPIT_VERSION_UNSUPPORTED',
      });
      await expect(client.release('id', ['user@example.test'])).rejects.toMatchObject({
        code: 'MAILPIT_VERSION_UNSUPPORTED',
      });
      await expect(client.setChaos({})).rejects.toMatchObject({
        code: 'MAILPIT_VERSION_UNSUPPORTED',
      });
      expect(fake.calls).toHaveLength(3);
    },
  );

  it('blocks mutations in read-only mode but allows reads', async () => {
    const now = 0;
    const { client, fake } = createClient(
      [...probeSteps({ spec: 'different-spec' }), json({ ID: 'id', Subject: 'still readable' })],
      { now: () => now },
    );

    await expect(client.deleteMessages(['id'])).rejects.toMatchObject({
      code: 'MAILPIT_VERSION_UNSUPPORTED',
    });
    expect(fake.calls).toHaveLength(3);

    const message = await client.getMessage('id');
    expect(message.Subject).toBe('still readable');
    expect(fake.calls).toHaveLength(4);
    expect(fake.calls[3]?.method).toBe('GET');
  });

  it('caches a successful capability probe for five seconds', async () => {
    let now = 0;
    const { client, fake } = createClient([...probeSteps(), ...probeSteps()], { now: () => now });

    await client.probeCapabilities();
    expect(fake.calls).toHaveLength(3);

    await client.probeCapabilities();
    expect(fake.calls).toHaveLength(3);

    now = 6000;
    await client.probeCapabilities();
    expect(fake.calls).toHaveLength(6);
  });

  it('blocks release when relay is disabled', async () => {
    const { client, fake } = createClient([...probeSteps()]);

    await expect(client.release('id', ['user@example.test'])).rejects.toMatchObject({
      code: 'MAILPIT_RELAY_DISABLED',
    });
    expect(fake.calls).toHaveLength(3);
  });

  it('blocks spam checks when the service is disabled', async () => {
    const { client, fake } = createClient([...probeSteps()]);

    await expect(client.spamAssassinCheck('id')).rejects.toMatchObject({
      code: 'MAILPIT_SPAM_DISABLED',
    });
    await expect(client.rspamdCheck('id')).rejects.toMatchObject({
      code: 'MAILPIT_SPAM_DISABLED',
    });
    expect(fake.calls).toHaveLength(3);
  });

  it('blocks chaos reads and writes when chaos is disabled', async () => {
    const { client, fake } = createClient([
      ...probeSteps({ webui: { ...webui, ChaosEnabled: false } }),
    ]);

    await expect(client.getChaos()).rejects.toMatchObject({ code: 'MAILPIT_CHAOS_DISABLED' });
    await expect(client.setChaos({})).rejects.toMatchObject({
      code: 'MAILPIT_CHAOS_DISABLED',
    });
    expect(fake.calls).toHaveLength(3);
  });

  it('sends read status and tags only after the capability probe', async () => {
    const { client, fake } = createClient([...probeSteps(), text('ok'), text('ok')]);

    await client.setReadStatus({ ids: ['a'], read: true });
    expect(fake.calls[3]?.method).toBe('PUT');
    expect(fake.calls[3]?.body).toBe(JSON.stringify({ IDs: ['a'], Read: true }));

    await client.setTags(['a'], ['wb.project.demo']);
    expect(fake.calls[4]?.method).toBe('PUT');
    expect(fake.calls[4]?.body).toBe(JSON.stringify({ IDs: ['a'], Tags: ['wb.project.demo'] }));
  });

  it('maps a message 404 to MESSAGE_NOT_FOUND', async () => {
    const { client } = createClient([text('not found', 404)]);
    await expect(client.getMessage('missing')).rejects.toMatchObject({
      code: 'MESSAGE_NOT_FOUND',
    });
  });

  it('maps a part 404 to NOT_FOUND', async () => {
    const { client } = createClient([text('not found', 404)]);
    await expect(client.getPart('id', '9.9')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('maps network errors to MAILPIT_UNREACHABLE', async () => {
    const { client } = createClient([new TypeError('fetch failed')], { maxRetries: 0 });
    await expect(client.getInfo()).rejects.toMatchObject({ code: 'MAILPIT_UNREACHABLE' });
  });
});
