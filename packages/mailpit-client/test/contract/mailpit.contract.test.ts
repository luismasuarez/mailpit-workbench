import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MailpitClient } from '../../src/client.js';
import { MailpitSmtpClient } from '../../src/smtp-client.js';
import {
  assertContractEnvironment,
  CONTRACT_API,
  CONTRACT_SMTP_HOST,
  CONTRACT_SMTP_PORT,
} from './preflight.js';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const runId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const tag = 'wb.contract.' + runId;
const extraTag = 'wb.contract.extra.' + runId;
const renamedTag = 'wb.contract.renamed.' + runId;

const taggedMessageId = '<contract-' + runId + '@example.test>';
const htmlMessageId = '<contract-html-' + runId + '@example.test>';

const client = new MailpitClient({
  baseUrl: CONTRACT_API,
  timeoutMs: 10_000,
  maxRetries: 0,
});
const smtp = new MailpitSmtpClient({
  host: CONTRACT_SMTP_HOST,
  port: CONTRACT_SMTP_PORT,
  timeoutMs: 10_000,
  beforeSend: () => client.assertWritable('smtp.sendRaw'),
});

let taggedId = '';
let htmlId = '';

function fixture(name: string, values: Record<string, string>): string {
  let raw = readFileSync(path.join(packageRoot, 'test/fixtures', name), 'utf8');
  for (const [key, value] of Object.entries(values)) {
    raw = raw.split('{{' + key + '}}').join(value);
  }
  return raw.replace(/\r?\n/g, '\r\n');
}

async function waitForMessages(query: string, expected: number): Promise<void> {
  const deadline = Date.now() + 10_000;
  for (;;) {
    const summary = await client.searchMessages({ query, limit: 100 });
    if (summary.messages_count >= expected) {
      return;
    }
    if (Date.now() >= deadline) {
      throw new Error(
        'Timed out waiting for ' +
          expected +
          ' messages with ' +
          query +
          '; got ' +
          summary.messages_count,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

beforeAll(async () => {
  await assertContractEnvironment();

  await smtp.sendRaw({
    from: 'contract@example.test',
    to: ['recipient@example.test'],
    raw: fixture('raw-tagged.eml', {
      RUN_ID: runId,
      TAG: tag,
      MESSAGE_ID: taggedMessageId.slice(1, -1),
    }),
  });
  await smtp.sendRaw({
    from: 'contract@example.test',
    to: ['recipient@example.test'],
    raw: fixture('raw-html-attachment.eml', {
      RUN_ID: runId,
      TAG: tag,
      HTML_MESSAGE_ID: htmlMessageId.slice(1, -1),
    }),
  });

  await waitForMessages('tag:' + tag, 2);
  const summary = await client.searchMessages({ query: 'tag:' + tag, limit: 10 });
  const tagged = summary.messages.find(
    (message) =>
      message.Subject?.includes(runId) === true && message.Subject?.includes('HTML') !== true,
  );
  const html = summary.messages.find((message) => message.Subject?.includes('HTML') === true);
  if (tagged === undefined || html === undefined) {
    throw new Error('The contract fixtures were not indexed as expected');
  }
  taggedId = tagged.ID;
  htmlId = html.ID;
}, 30_000);

afterAll(async () => {
  try {
    await client.deleteBySearch('tag:' + tag);
  } catch {
    // Best effort: the test instance may already be gone.
  }
});

describe('Mailpit v1.34.1 contract', () => {
  it('reads instance info', async () => {
    const info = await client.getInfo();
    expect(info.Version).toBe('v1.34.1');
    expect(info.Messages).toBeGreaterThanOrEqual(2);
  });

  it('reads capabilities from webui', async () => {
    const webui = await client.getWebUi();
    expect(webui.MessageRelay?.Enabled).toBe(false);
    expect(webui.SpamAssassin).toBe(false);
    expect(webui.Rspamd).toBe(false);
    expect(webui.ChaosEnabled).toBe(true);
  });

  it('probes the pinned capability report', async () => {
    const report = await client.probeCapabilities({ refresh: true });
    expect(report.version).toBe('v1.34.1');
    expect(report.mode).toBe('full');
    expect(report.compatible).toBe(true);
    expect(report.openapi.status).toBe('match');
    expect(report.capabilities.chaos).toBe(true);
  });

  it('lists and searches messages', async () => {
    const list = await client.listMessages({ limit: 10 });
    expect(typeof list.messages_count).toBe('number');
    expect(Array.isArray(list.messages)).toBe(true);

    const search = await client.searchMessages({ query: 'tag:' + tag, limit: 10 });
    expect(search.messages_count).toBeGreaterThanOrEqual(2);
    expect(search.messages.every((message) => message.Tags?.includes(tag) === true)).toBe(true);
  });

  it('reads headers and raw MIME with X-Tags', async () => {
    const headers = await client.getHeaders(taggedId);
    expect(headers['Subject']?.[0]).toContain(runId);

    const raw = await client.getRaw(taggedId);
    expect(raw).toContain('X-Tags: ' + tag);
    expect(raw).toContain('.dot-stuffed line');
  });

  it('renders text and HTML views', async () => {
    const text = await client.getViewText(taggedId);
    expect(text).toContain('Contract body for ' + runId);

    const html = await client.getViewHtml(htmlId);
    expect(html).toContain('Contract HTML ' + runId);
  });

  it('reads the message detail and its attachment part', async () => {
    const message = await client.getMessage(htmlId);
    expect(message.Subject).toContain('HTML');
    const attachment = message.Attachments?.[0];
    expect(attachment).toBeDefined();
    expect(attachment?.PartID).toBeTruthy();

    const part = await client.getPart(htmlId, attachment?.PartID ?? '');
    expect(part.contentType).toContain('text/plain');
    const body = new TextDecoder().decode(part.data);
    expect(body).toContain('attachment-body-' + runId);
  });

  it('sets read status and tags', async () => {
    await client.setReadStatus({ ids: [taggedId], read: false });
    let search = await client.searchMessages({
      query: 'tag:' + tag + ' is:unread',
      limit: 10,
    });
    expect(search.messages.some((message) => message.ID === taggedId)).toBe(true);

    await client.setReadStatus({ ids: [taggedId], read: true });
    search = await client.searchMessages({ query: 'tag:' + tag + ' is:read', limit: 10 });
    expect(search.messages.some((message) => message.ID === taggedId)).toBe(true);

    await client.setTags([taggedId], [tag, extraTag]);
    expect(await client.getTags()).toEqual(expect.arrayContaining([tag, extraTag]));

    await client.renameTag(extraTag, renamedTag);
    expect(await client.getTags()).toEqual(expect.arrayContaining([renamedTag]));
    expect(await client.getTags()).not.toContain(extraTag);

    await client.deleteTag(renamedTag);
    expect(await client.getTags()).not.toContain(renamedTag);
  });

  it('runs HTML and link checks', async () => {
    const htmlCheck = await client.htmlCheck(htmlId);
    expect(htmlCheck.Total).toBeDefined();
    expect(Array.isArray(htmlCheck.Warnings)).toBe(true);

    const linkCheck = await client.linkCheck(htmlId);
    expect(typeof linkCheck.Errors).toBe('number');
    expect(Array.isArray(linkCheck.Links)).toBe(true);
  });

  it('reports disabled spam and relay capabilities', async () => {
    await expect(client.spamAssassinCheck(taggedId)).rejects.toMatchObject({
      code: 'MAILPIT_SPAM_DISABLED',
    });
    await expect(client.rspamdCheck(taggedId)).rejects.toMatchObject({
      code: 'MAILPIT_SPAM_DISABLED',
    });
    await expect(client.release(taggedId, ['recipient@example.test'])).rejects.toMatchObject({
      code: 'MAILPIT_RELAY_DISABLED',
    });
  });

  it('reads and writes chaos on the dedicated instance', async () => {
    const current = await client.getChaos();
    expect(current.Sender).toBeDefined();

    const updated = await client.setChaos({
      Sender: { ErrorCode: 451, Probability: 0 },
      Recipient: { ErrorCode: 451, Probability: 0 },
      Authentication: { ErrorCode: 535, Probability: 0 },
    });
    expect(updated.Sender?.ErrorCode).toBe(451);
    expect(updated.Sender?.Probability).toBe(0);
  });

  it('deletes messages by id', async () => {
    await client.deleteMessages([taggedId]);
    let search = await client.searchMessages({ query: 'tag:' + tag, limit: 10 });
    expect(search.messages_count).toBe(1);

    await client.deleteMessages([htmlId]);
    search = await client.searchMessages({ query: 'tag:' + tag, limit: 10 });
    expect(search.messages_count).toBe(0);
  });
});
