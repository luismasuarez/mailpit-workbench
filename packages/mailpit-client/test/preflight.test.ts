import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { assertContractEnvironment } from './contract/preflight.js';

const spec = readFileSync(
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../openapi/mailpit-v1.34.1.json'),
  'utf8',
);

type Fake = (input: string, init?: RequestInit) => Promise<Response>;

function fakeFetch(options: {
  version?: string;
  openapi?: string;
  chaos?: boolean;
  offline?: boolean;
}): Fake {
  return async (input) => {
    if (options.offline === true) {
      throw new TypeError('offline');
    }
    if (input.endsWith('/api/v1/info')) {
      return new Response(JSON.stringify({ Version: options.version ?? 'v1.34.1' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (input.endsWith('/api/v1/openapi.json')) {
      return new Response(options.openapi ?? spec, { status: 200 });
    }
    if (input.endsWith('/api/v1/webui')) {
      return new Response(JSON.stringify({ ChaosEnabled: options.chaos ?? true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response('not found', { status: 404 });
  };
}

describe('contract preflight', () => {
  it('accepts the pinned instance', async () => {
    await expect(assertContractEnvironment(fakeFetch({}))).resolves.toBeUndefined();
  });

  it('fails clearly when Mailpit is unavailable', async () => {
    await expect(assertContractEnvironment(fakeFetch({ offline: true }))).rejects.toThrow(
      /Mailpit no disponible.*docker compose -p mpw-contract/,
    );
  });

  it('fails clearly on an unexpected version', async () => {
    await expect(assertContractEnvironment(fakeFetch({ version: 'v1.35.0' }))).rejects.toThrow(
      /Se esperaba Mailpit v1\.34\.1, se encontró v1\.35\.0/,
    );
  });

  it('fails clearly on OpenAPI drift', async () => {
    await expect(
      assertContractEnvironment(fakeFetch({ openapi: 'different spec' })),
    ).rejects.toThrow(/OpenAPI drift/);
  });

  it('fails clearly when chaos is disabled', async () => {
    await expect(assertContractEnvironment(fakeFetch({ chaos: false }))).rejects.toThrow(
      /MP_ENABLE_CHAOS=1/,
    );
  });
});
