import { describe, expect, it } from 'vitest';
import { createRetryingFetch, RetryFetchError, retryAfterMs } from '../src/http.js';
import { createFakeFetch, json, pendingUntilAbort, text } from './helpers/fake-fetch.js';

function policy(maxRetries = 2, timeoutMs = 100) {
  return { maxRetries, timeoutMs };
}

describe('retrying fetch', () => {
  it('retries GET on 503 with bounded backoff', async () => {
    const sleeps: number[] = [];
    const fake = createFakeFetch([text('busy', 503), text('busy', 503), json({ ok: true })]);
    const fetchImpl = createRetryingFetch(policy(), {
      fetchImpl: fake.fetch,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });

    const response = await fetchImpl(new Request('http://mailpit.test/api/v1/info'));

    expect(response.status).toBe(200);
    expect(fake.calls).toHaveLength(3);
    expect(sleeps).toEqual([200, 400]);
  });

  it('never retries a non-GET request', async () => {
    const fake = createFakeFetch([text('busy', 503), json({ ok: true })]);
    const fetchImpl = createRetryingFetch(policy(), { fetchImpl: fake.fetch });

    const response = await fetchImpl(
      new Request('http://mailpit.test/api/v1/messages', { method: 'PUT', body: '{}' }),
    );

    expect(response.status).toBe(503);
    expect(fake.calls).toHaveLength(1);
  });

  it('honors Retry-After when it is inside the cap', async () => {
    const sleeps: number[] = [];
    const fake = createFakeFetch([
      new Response('', { status: 429, headers: { 'retry-after': '1' } }),
      json({ ok: true }),
    ]);
    const fetchImpl = createRetryingFetch(policy(), {
      fetchImpl: fake.fetch,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });

    const response = await fetchImpl(new Request('http://mailpit.test/api/v1/info'));

    expect(response.status).toBe(200);
    expect(sleeps).toEqual([1000]);
    expect(fake.calls).toHaveLength(2);
  });

  it('does not retry a Retry-After beyond the cap', async () => {
    const fake = createFakeFetch([
      new Response('', { status: 429, headers: { 'retry-after': '10' } }),
      json({ ok: true }),
    ]);
    const fetchImpl = createRetryingFetch(policy(), { fetchImpl: fake.fetch });

    const response = await fetchImpl(new Request('http://mailpit.test/api/v1/info'));

    expect(response.status).toBe(429);
    expect(fake.calls).toHaveLength(1);
  });

  it('retries GET after network errors', async () => {
    const sleeps: number[] = [];
    const fake = createFakeFetch([
      new TypeError('fetch failed'),
      new TypeError('fetch failed'),
      json({ ok: true }),
    ]);
    const fetchImpl = createRetryingFetch(policy(), {
      fetchImpl: fake.fetch,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });

    const response = await fetchImpl(new Request('http://mailpit.test/api/v1/info'));

    expect(response.status).toBe(200);
    expect(fake.calls).toHaveLength(3);
    expect(sleeps).toEqual([200, 400]);
  });

  it('maps a timeout to RetryFetchError after retries', async () => {
    const fake = createFakeFetch([pendingUntilAbort, pendingUntilAbort]);
    const fetchImpl = createRetryingFetch(policy(1, 10), {
      fetchImpl: fake.fetch,
      sleep: async () => undefined,
    });

    await expect(fetchImpl(new Request('http://mailpit.test/api/v1/info'))).rejects.toMatchObject({
      reason: 'timeout',
    } satisfies Partial<RetryFetchError>);
    expect(fake.calls).toHaveLength(2);
  });

  it('does not retry when the caller aborts', async () => {
    const controller = new AbortController();
    controller.abort();
    const fake = createFakeFetch([pendingUntilAbort, json({ ok: true })]);
    const fetchImpl = createRetryingFetch(policy(), { fetchImpl: fake.fetch });

    await expect(
      fetchImpl(new Request('http://mailpit.test/api/v1/info', { signal: controller.signal })),
    ).rejects.toMatchObject({ reason: 'aborted' } satisfies Partial<RetryFetchError>);
    expect(fake.calls).toHaveLength(1);
  });

  it('does not retry a 404', async () => {
    const fake = createFakeFetch([text('not found', 404), json({ ok: true })]);
    const fetchImpl = createRetryingFetch(policy(), { fetchImpl: fake.fetch });

    const response = await fetchImpl(new Request('http://mailpit.test/api/v1/info'));

    expect(response.status).toBe(404);
    expect(fake.calls).toHaveLength(1);
  });

  it('parses Retry-After seconds and dates', () => {
    const seconds = new Response('', { status: 429, headers: { 'retry-after': '2' } });
    expect(retryAfterMs(seconds, 0)).toBe(2000);

    const date = new Response('', {
      status: 429,
      headers: { 'retry-after': new Date(10_000).toUTCString() },
    });
    expect(retryAfterMs(date, 4000)).toBe(6000);
  });
});
