import type { FetchLike } from '../../src/http.js';

export interface FetchCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

export type FetchStep = Response | Error | ((request: Request) => Response | Promise<Response>);

export function createFakeFetch(steps: FetchStep[]): {
  fetch: FetchLike;
  calls: FetchCall[];
} {
  const queue = [...steps];
  const calls: FetchCall[] = [];

  const fetchImpl: FetchLike = async (request) => {
    const body = request.body === null ? '' : await request.clone().text();
    calls.push({
      url: request.url,
      method: request.method,
      headers: new Headers(request.headers),
      body,
    });

    const step = queue.shift();
    if (step === undefined) {
      throw new Error('No fake response left for ' + request.url);
    }
    if (step instanceof Error) {
      throw step;
    }
    if (typeof step === 'function') {
      return step(request);
    }
    return step;
  };

  return { fetch: fetchImpl, calls };
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

export function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/plain', ...headers },
  });
}

export function empty(status = 204): Response {
  return new Response(null, { status });
}

export function pendingUntilAbort(request: Request): Promise<Response> {
  return new Promise<Response>((_resolve, reject) => {
    if (request.signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    request.signal.addEventListener(
      'abort',
      () => reject(new DOMException('Aborted', 'AbortError')),
      { once: true },
    );
  });
}
