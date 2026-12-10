export type FetchLike = (input: Request, init?: RequestInit) => Promise<Response>;

export interface RequestPolicy {
  timeoutMs: number;
  maxRetries: number;
}

export interface CallOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  maxRetries?: number;
}

export interface RetryFetchOptions {
  fetchImpl?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
  maxRetryAfterMs?: number;
}

export type RetryFailureReason = 'timeout' | 'aborted' | 'network';

export class RetryFetchError extends Error {
  readonly reason: RetryFailureReason;

  constructor(reason: RetryFailureReason, message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'RetryFetchError';
    this.reason = reason;
  }
}

export function resolvePolicy(defaults: RequestPolicy, options?: CallOptions): RequestPolicy {
  return {
    timeoutMs: options?.timeoutMs ?? defaults.timeoutMs,
    maxRetries: Math.max(0, options?.maxRetries ?? defaults.maxRetries),
  };
}

export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status === 502 || status === 503 || status === 504;
}

export function retryAfterMs(response: Response, now = Date.now()): number | undefined {
  const header = response.headers.get('retry-after');
  if (header === null) {
    return undefined;
  }

  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.round(seconds * 1000);
  }

  const date = Date.parse(header);
  if (Number.isNaN(date)) {
    return undefined;
  }

  return Math.max(0, date - now);
}

function backoffMs(attempt: number): number {
  return 200 * 2 ** attempt;
}

export function createRetryingFetch(
  policy: RequestPolicy,
  options: RetryFetchOptions = {},
): FetchLike {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const sleep =
    options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const maxRetryAfterMs = options.maxRetryAfterMs ?? 2000;

  return async (input, init) => {
    const method = input.method.toUpperCase();
    const retryable = method === 'GET';
    let attempt = 0;

    for (;;) {
      const callerSignal = input.signal;
      const timeoutSignal = AbortSignal.timeout(policy.timeoutMs);
      const signal = AbortSignal.any([callerSignal, timeoutSignal]);
      const attemptRequest = new Request(input, { signal });

      let response: Response;
      try {
        response = await fetchImpl(attemptRequest, init ? { ...init, signal } : { signal });
      } catch (error) {
        if (callerSignal.aborted) {
          throw new RetryFetchError('aborted', 'Mailpit request aborted', error);
        }

        if (!retryable || attempt >= policy.maxRetries) {
          const reason: RetryFailureReason = timeoutSignal.aborted ? 'timeout' : 'network';
          throw new RetryFetchError(
            reason,
            reason === 'timeout' ? 'Mailpit request timed out' : 'Mailpit request failed',
            error,
          );
        }

        await sleep(backoffMs(attempt));
        attempt += 1;
        continue;
      }

      if (
        !retryable ||
        response.ok ||
        !isRetryableStatus(response.status) ||
        attempt >= policy.maxRetries
      ) {
        return response;
      }

      const retryAfter = retryAfterMs(response);
      if (retryAfter !== undefined && retryAfter > maxRetryAfterMs) {
        return response;
      }

      await sleep(retryAfter ?? backoffMs(attempt));
      attempt += 1;
    }
  };
}
