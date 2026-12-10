import createClient, { type Client, type ClientOptions } from 'openapi-fetch';
import type { CapabilityReport } from '@mpw/contracts';
import { probeCapabilities, type CapabilitySource } from './capabilities.js';
import {
  MAILPIT_CAPABILITY_TTL_MS,
  MAILPIT_DEFAULT_MAX_RETRIES,
  MAILPIT_DEFAULT_TIMEOUT_MS,
  MAILPIT_MAX_PAGE_SIZE,
  MAILPIT_MAX_PART_BYTES,
  MAILPIT_MAX_RAW_BYTES,
  MAILPIT_MAX_TAG_LENGTH,
  MAILPIT_MAX_TAGS,
  MAILPIT_OPENAPI_SHA256,
  MAILPIT_PROBE_TIMEOUT_MS,
} from './constants.js';
import { MailpitError, mapHttpError, mapNetworkError } from './errors.js';
import {
  createRetryingFetch,
  resolvePolicy,
  retryAfterMs,
  type CallOptions,
  type FetchLike,
  type RequestPolicy,
} from './http.js';
import type { paths } from './generated/mailpit.js';
import type {
  MailpitChaos,
  MailpitHeaders,
  MailpitHtmlCheck,
  MailpitInfo,
  MailpitLinkCheck,
  MailpitMessage,
  MailpitMessagesSummary,
  MailpitPart,
  MailpitRspamdCheck,
  MailpitSpamAssassinCheck,
  MailpitWebUi,
} from './types.js';

export type MailpitCallOptions = CallOptions;

export interface MailpitAuth {
  username: string;
  password: string;
}

export interface MailpitClientOptions {
  baseUrl: string;
  auth?: MailpitAuth;
  timeoutMs?: number;
  maxRetries?: number;
  capabilityTtlMs?: number;
  maxPageSize?: number;
  maxTags?: number;
  maxPartBytes?: number;
  maxRawBytes?: number;
  expectedOpenApiHash?: string;
  fetch?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export interface ProbeCallOptions {
  refresh?: boolean;
}

export interface ListMessagesParams {
  start?: number;
  limit?: number;
}

export interface SearchMessagesParams {
  query: string;
  start?: number;
  limit?: number;
  tz?: string;
}

export interface SetReadStatusInput {
  ids?: string[];
  search?: string;
  read: boolean;
  tz?: string;
}

export interface LinkCheckParams {
  follow?: boolean;
}

export interface ViewHtmlParams {
  embed?: boolean;
}

interface AnyFetchResponse {
  data?: unknown;
  error?: unknown;
  response: Response;
}

interface RequestContext {
  messageScoped?: boolean;
  partId?: string;
}

export class MailpitClient implements CapabilitySource {
  private readonly client: Client<paths>;
  private readonly baseUrl: string;
  private readonly authHeader: string | undefined;
  private readonly defaultPolicy: RequestPolicy;
  private readonly fetchImpl: FetchLike;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly now: () => number;
  private readonly capabilityTtlMs: number;
  private readonly maxPageSize: number;
  private readonly maxTags: number;
  private readonly maxPartBytes: number;
  private readonly maxRawBytes: number;
  private readonly expectedOpenApiHash: string;
  private capabilityCache: { report: CapabilityReport; at: number } | undefined;

  constructor(options: MailpitClientOptions) {
    if (options.baseUrl.trim().length === 0) {
      throw new Error('MailpitClient baseUrl is required');
    }

    const parsed = new URL(options.baseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('MailpitClient baseUrl must use http or https');
    }

    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    if (
      options.auth !== undefined &&
      (options.auth.username.length === 0 || options.auth.password.length === 0)
    ) {
      throw new Error('MailpitClient auth requires username and password');
    }
    this.authHeader =
      options.auth === undefined
        ? undefined
        : 'Basic ' +
          Buffer.from(options.auth.username + ':' + options.auth.password).toString('base64');

    this.defaultPolicy = {
      timeoutMs: options.timeoutMs ?? MAILPIT_DEFAULT_TIMEOUT_MS,
      maxRetries: options.maxRetries ?? MAILPIT_DEFAULT_MAX_RETRIES,
    };
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.sleep =
      options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
    this.now = options.now ?? Date.now;
    this.capabilityTtlMs = options.capabilityTtlMs ?? MAILPIT_CAPABILITY_TTL_MS;
    this.maxPageSize = options.maxPageSize ?? MAILPIT_MAX_PAGE_SIZE;
    this.maxTags = options.maxTags ?? MAILPIT_MAX_TAGS;
    this.maxPartBytes = options.maxPartBytes ?? MAILPIT_MAX_PART_BYTES;
    this.maxRawBytes = options.maxRawBytes ?? MAILPIT_MAX_RAW_BYTES;
    this.expectedOpenApiHash = options.expectedOpenApiHash ?? MAILPIT_OPENAPI_SHA256;

    const clientOptions: ClientOptions = {
      baseUrl: this.baseUrl,
      fetch: createRetryingFetch(this.defaultPolicy, {
        fetchImpl: this.fetchImpl,
        sleep: this.sleep,
      }),
    };
    if (this.authHeader !== undefined) {
      clientOptions.headers = { Authorization: this.authHeader };
    }
    this.client = createClient<paths>(clientOptions);
  }

  private init(options?: CallOptions): { fetch: FetchLike; signal?: AbortSignal } {
    const policy = resolvePolicy(this.defaultPolicy, options);
    const init: { fetch: FetchLike; signal?: AbortSignal } = {
      fetch: createRetryingFetch(policy, { fetchImpl: this.fetchImpl, sleep: this.sleep }),
    };
    if (options?.signal !== undefined) {
      init.signal = options.signal;
    }
    return init;
  }

  private async requestWithResponse<T>(
    operation: string,
    fn: () => Promise<AnyFetchResponse>,
    context: RequestContext = {},
  ): Promise<{ data: T; response: Response }> {
    let result: AnyFetchResponse;
    try {
      result = await fn();
    } catch (error) {
      throw mapNetworkError(error, operation);
    }

    if (result.error !== undefined || !result.response.ok) {
      const bodyText = typeof result.error === 'string' ? result.error : undefined;
      const retryAfter = retryAfterMs(result.response);
      throw mapHttpError(result.response.status, operation, {
        ...(context.messageScoped === true ? { messageScoped: true } : {}),
        ...(context.partId === undefined ? {} : { partId: context.partId }),
        ...(bodyText === undefined ? {} : { bodyText }),
        ...(retryAfter === undefined ? {} : { retryAfterMs: retryAfter }),
      });
    }

    return { data: result.data as T, response: result.response };
  }

  private async request<T>(
    operation: string,
    fn: () => Promise<AnyFetchResponse>,
    context: RequestContext = {},
  ): Promise<T> {
    return (await this.requestWithResponse<T>(operation, fn, context)).data;
  }

  private validateId(id: string, operation: string): void {
    if (typeof id !== 'string' || id.trim().length === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'A message id is required', { operation });
    }
  }

  private validatePage(
    operation: string,
    start: number | undefined,
    limit: number | undefined,
  ): { start: number; limit: number } {
    const resolvedStart = start ?? 0;
    const resolvedLimit = limit ?? 50;
    if (!Number.isInteger(resolvedStart) || resolvedStart < 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'start must be a non-negative integer', {
        operation,
      });
    }
    if (!Number.isInteger(resolvedLimit) || resolvedLimit < 1 || resolvedLimit > this.maxPageSize) {
      throw new MailpitError(
        'MAILPIT_REQUEST_INVALID',
        'limit must be between 1 and ' + this.maxPageSize,
        { operation },
      );
    }
    return { start: resolvedStart, limit: resolvedLimit };
  }

  private validateTag(tag: string, operation: string): void {
    if (
      typeof tag !== 'string' ||
      tag.length < 1 ||
      tag.length > MAILPIT_MAX_TAG_LENGTH ||
      !/^[A-Za-z0-9._@ -]+$/.test(tag)
    ) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'tag is invalid', { operation });
    }
  }

  private validateEmailList(to: string[], operation: string): void {
    if (!Array.isArray(to) || to.length === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'At least one recipient is required', {
        operation,
      });
    }
    for (const address of to) {
      if (typeof address !== 'string' || address.trim().length === 0 || /[\r\n<>]/.test(address)) {
        throw new MailpitError('MAILPIT_REQUEST_INVALID', 'recipient address is invalid', {
          operation,
        });
      }
    }
  }

  async probeCapabilities(options: ProbeCallOptions = {}): Promise<CapabilityReport> {
    const now = this.now();
    if (
      options.refresh !== true &&
      this.capabilityCache !== undefined &&
      now - this.capabilityCache.at < this.capabilityTtlMs
    ) {
      return this.capabilityCache.report;
    }

    this.capabilityCache = undefined;
    const report = await probeCapabilities(this, {
      now: this.now,
      expectedHash: this.expectedOpenApiHash,
    });
    this.capabilityCache = { report, at: this.now() };
    return report;
  }

  async assertWritable(operation: string): Promise<void> {
    const report = await this.probeCapabilities();
    if (report.mode !== 'full') {
      throw new MailpitError(
        'MAILPIT_VERSION_UNSUPPORTED',
        'Mailpit is in ' + report.mode + ' mode',
        {
          operation,
          details: {
            mode: report.mode,
            version: report.version,
            ...(report.reason === undefined ? {} : { reason: report.reason }),
          },
        },
      );
    }
  }

  private async requireCapability(
    capability: 'relay' | 'chaos' | 'spamAssassin' | 'rspamd',
    operation: string,
  ): Promise<void> {
    const report = await this.probeCapabilities();
    if (report.capabilities[capability]) {
      return;
    }

    const code =
      capability === 'relay'
        ? 'MAILPIT_RELAY_DISABLED'
        : capability === 'chaos'
          ? 'MAILPIT_CHAOS_DISABLED'
          : 'MAILPIT_SPAM_DISABLED';
    throw new MailpitError(code, 'Mailpit capability is not enabled: ' + capability, {
      operation,
      details: { version: report.version },
    });
  }

  async getInfo(options?: CallOptions): Promise<MailpitInfo> {
    return this.request<MailpitInfo>('getInfo', async () => {
      const result = await this.client.GET('/api/v1/info', this.init(options));
      return result as unknown as AnyFetchResponse;
    });
  }

  async getWebUi(options?: CallOptions): Promise<MailpitWebUi> {
    return this.request<MailpitWebUi>('getWebUi', async () => {
      const result = await this.client.GET('/api/v1/webui', this.init(options));
      return result as unknown as AnyFetchResponse;
    });
  }

  async getOpenApiDocument(options?: CallOptions): Promise<string> {
    const policy = resolvePolicy({ timeoutMs: MAILPIT_PROBE_TIMEOUT_MS, maxRetries: 0 }, options);
    const fetchImpl = createRetryingFetch(policy, {
      fetchImpl: this.fetchImpl,
      sleep: this.sleep,
    });
    const headers = new Headers();
    if (this.authHeader !== undefined) {
      headers.set('Authorization', this.authHeader);
    }
    const request = new Request(this.baseUrl + '/api/v1/openapi.json', {
      method: 'GET',
      headers,
      ...(options?.signal === undefined ? {} : { signal: options.signal }),
    });

    let response: Response;
    try {
      response = await fetchImpl(request);
    } catch (error) {
      throw mapNetworkError(error, 'getOpenApiDocument');
    }

    if (!response.ok) {
      const retryAfter = retryAfterMs(response);
      throw mapHttpError(response.status, 'getOpenApiDocument', {
        ...(retryAfter === undefined ? {} : { retryAfterMs: retryAfter }),
      });
    }

    return response.text();
  }

  async listMessages(
    params: ListMessagesParams = {},
    options?: CallOptions,
  ): Promise<MailpitMessagesSummary> {
    const page = this.validatePage('listMessages', params.start, params.limit);
    return this.request<MailpitMessagesSummary>('listMessages', async () => {
      const result = await this.client.GET('/api/v1/messages', {
        ...this.init(options),
        params: { query: page },
      });
      return result as unknown as AnyFetchResponse;
    });
  }

  async searchMessages(
    params: SearchMessagesParams,
    options?: CallOptions,
  ): Promise<MailpitMessagesSummary> {
    if (typeof params.query !== 'string' || params.query.trim().length === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'A search query is required', {
        operation: 'searchMessages',
      });
    }
    const page = this.validatePage('searchMessages', params.start, params.limit);
    const query = {
      query: params.query,
      start: String(page.start),
      limit: String(page.limit),
      ...(params.tz === undefined ? {} : { tz: params.tz }),
    };
    return this.request<MailpitMessagesSummary>('searchMessages', async () => {
      const result = await this.client.GET('/api/v1/search', {
        ...this.init(options),
        params: { query },
      });
      return result as unknown as AnyFetchResponse;
    });
  }

  async getMessage(id: string, options?: CallOptions): Promise<MailpitMessage> {
    this.validateId(id, 'getMessage');
    return this.request<MailpitMessage>(
      'getMessage',
      async () => {
        const result = await this.client.GET('/api/v1/message/{id}', {
          ...this.init(options),
          params: { path: { id } },
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
  }

  async getHeaders(id: string, options?: CallOptions): Promise<MailpitHeaders> {
    this.validateId(id, 'getHeaders');
    return this.request<MailpitHeaders>(
      'getHeaders',
      async () => {
        const result = await this.client.GET('/api/v1/message/{id}/headers', {
          ...this.init(options),
          params: { path: { id } },
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
  }

  async getRaw(id: string, options?: CallOptions): Promise<string> {
    this.validateId(id, 'getRaw');
    const raw = await this.request<string>(
      'getRaw',
      async () => {
        const result = await this.client.GET('/api/v1/message/{id}/raw', {
          ...this.init(options),
          params: { path: { id } },
          parseAs: 'text',
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
    const size = Buffer.byteLength(raw);
    if (size > this.maxRawBytes) {
      throw new MailpitError('LIMIT_EXCEEDED', 'Raw message exceeds the size limit', {
        operation: 'getRaw',
        details: { size, max: this.maxRawBytes },
      });
    }
    return raw;
  }

  async getViewHtml(
    id: string,
    params: ViewHtmlParams = {},
    options?: CallOptions,
  ): Promise<string> {
    this.validateId(id, 'getViewHtml');
    const embed = params.embed !== false;
    const html = await this.request<string>(
      'getViewHtml',
      async () => {
        const result = await this.client.GET('/view/{id}.html', {
          ...this.init(options),
          params: {
            path: { id },
            ...(embed ? { query: { embed: '1' } } : {}),
          },
          parseAs: 'text',
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
    const size = Buffer.byteLength(html);
    if (size > this.maxRawBytes) {
      throw new MailpitError('LIMIT_EXCEEDED', 'Rendered message exceeds the size limit', {
        operation: 'getViewHtml',
        details: { size, max: this.maxRawBytes },
      });
    }
    return html;
  }

  async getViewText(id: string, options?: CallOptions): Promise<string> {
    this.validateId(id, 'getViewText');
    return this.request<string>(
      'getViewText',
      async () => {
        const result = await this.client.GET('/view/{id}.txt', {
          ...this.init(options),
          params: { path: { id } },
          parseAs: 'text',
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
  }

  async getPart(id: string, partId: string, options?: CallOptions): Promise<MailpitPart> {
    this.validateId(id, 'getPart');
    if (typeof partId !== 'string' || partId.trim().length === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'A part id is required', {
        operation: 'getPart',
      });
    }

    const { data, response } = await this.requestWithResponse<ArrayBuffer>(
      'getPart',
      async () => {
        const result = await this.client.GET('/api/v1/message/{id}/part/{partID}', {
          ...this.init(options),
          params: { path: { id, partID: partId } },
          parseAs: 'arrayBuffer',
        });
        return result as unknown as AnyFetchResponse;
      },
      { partId },
    );

    if (!(data instanceof ArrayBuffer)) {
      throw new MailpitError('MAILPIT_UPSTREAM_ERROR', 'Mailpit returned an invalid part', {
        operation: 'getPart',
      });
    }

    const bytes = new Uint8Array(data);
    if (bytes.byteLength > this.maxPartBytes) {
      throw new MailpitError('LIMIT_EXCEEDED', 'Attachment exceeds the size limit', {
        operation: 'getPart',
        details: { size: bytes.byteLength, max: this.maxPartBytes },
      });
    }

    const contentType = response.headers.get('content-type') ?? 'application/octet-stream';
    const disposition = response.headers.get('content-disposition');
    return {
      data: bytes,
      contentType,
      ...(disposition === null ? {} : { contentDisposition: disposition }),
    };
  }

  async setReadStatus(input: SetReadStatusInput, options?: CallOptions): Promise<void> {
    const ids = (input.ids ?? []).filter((id) => id.length > 0);
    const search = input.search?.trim();
    if (ids.length === 0 && (search === undefined || search.length === 0)) {
      throw new MailpitError(
        'MAILPIT_REQUEST_INVALID',
        'setReadStatus requires ids or a search query',
        { operation: 'setReadStatus' },
      );
    }
    await this.assertWritable('setReadStatus');

    const body: { IDs: string[]; Search?: string; Read: boolean } = {
      IDs: ids,
      Read: input.read,
    };
    if (search !== undefined && search.length > 0) {
      body.Search = search;
    }
    const params = input.tz === undefined ? {} : { query: { tz: input.tz } };

    await this.request<string>('setReadStatus', async () => {
      const result = await this.client.PUT('/api/v1/messages', {
        ...this.init(options),
        params,
        body,
        parseAs: 'text',
      });
      return result as unknown as AnyFetchResponse;
    });
  }

  async deleteMessages(ids: string[], options?: CallOptions): Promise<void> {
    const uniqueIds = [...new Set(ids.filter((id) => id.length > 0))];
    if (uniqueIds.length === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'deleteMessages requires ids', {
        operation: 'deleteMessages',
      });
    }
    await this.assertWritable('deleteMessages');

    await this.request<string>('deleteMessages', async () => {
      const result = await this.client.DELETE('/api/v1/messages', {
        ...this.init(options),
        body: { IDs: uniqueIds },
        parseAs: 'text',
      });
      return result as unknown as AnyFetchResponse;
    });
  }

  async deleteBySearch(query: string, options?: CallOptions): Promise<void> {
    const normalized = query.trim();
    if (normalized.length === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'deleteBySearch requires a query', {
        operation: 'deleteBySearch',
      });
    }
    await this.assertWritable('deleteBySearch');

    await this.request<string>('deleteBySearch', async () => {
      const result = await this.client.DELETE('/api/v1/search', {
        ...this.init(options),
        params: { query: { query: normalized } },
        parseAs: 'text',
      });
      return result as unknown as AnyFetchResponse;
    });
  }

  async getTags(options?: CallOptions): Promise<string[]> {
    return this.request<string[]>('getTags', async () => {
      const result = await this.client.GET('/api/v1/tags', this.init(options));
      return result as unknown as AnyFetchResponse;
    });
  }

  async setTags(ids: string[], tags: string[], options?: CallOptions): Promise<void> {
    const uniqueIds = [...new Set(ids.filter((id) => id.length > 0))];
    if (uniqueIds.length === 0) {
      throw new MailpitError('MAILPIT_REQUEST_INVALID', 'setTags requires ids', {
        operation: 'setTags',
      });
    }
    if (tags.length > this.maxTags) {
      throw new MailpitError('LIMIT_EXCEEDED', 'Too many tags for one message', {
        operation: 'setTags',
        details: { count: tags.length, max: this.maxTags },
      });
    }
    for (const tag of tags) {
      this.validateTag(tag, 'setTags');
    }
    await this.assertWritable('setTags');

    await this.request<string>('setTags', async () => {
      const result = await this.client.PUT('/api/v1/tags', {
        ...this.init(options),
        body: { IDs: uniqueIds, Tags: tags },
        parseAs: 'text',
      });
      return result as unknown as AnyFetchResponse;
    });
  }

  async renameTag(from: string, to: string, options?: CallOptions): Promise<void> {
    this.validateTag(from, 'renameTag');
    this.validateTag(to, 'renameTag');
    await this.assertWritable('renameTag');

    await this.request<string>('renameTag', async () => {
      const result = await this.client.PUT('/api/v1/tags/{tag}', {
        ...this.init(options),
        params: { path: { tag: from } },
        body: { Name: to },
        parseAs: 'text',
      });
      return result as unknown as AnyFetchResponse;
    });
  }

  async deleteTag(tag: string, options?: CallOptions): Promise<void> {
    this.validateTag(tag, 'deleteTag');
    await this.assertWritable('deleteTag');

    await this.request<string>('deleteTag', async () => {
      const result = await this.client.DELETE('/api/v1/tags/{tag}', {
        ...this.init(options),
        params: { path: { tag } },
        parseAs: 'text',
      });
      return result as unknown as AnyFetchResponse;
    });
  }

  async htmlCheck(id: string, options?: CallOptions): Promise<MailpitHtmlCheck> {
    this.validateId(id, 'htmlCheck');
    return this.request<MailpitHtmlCheck>(
      'htmlCheck',
      async () => {
        const result = await this.client.GET('/api/v1/message/{id}/html-check', {
          ...this.init(options),
          params: { path: { id } },
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
  }

  async linkCheck(
    id: string,
    params: LinkCheckParams = {},
    options?: CallOptions,
  ): Promise<MailpitLinkCheck> {
    this.validateId(id, 'linkCheck');
    return this.request<MailpitLinkCheck>(
      'linkCheck',
      async () => {
        const result = await this.client.GET('/api/v1/message/{id}/link-check', {
          ...this.init(options),
          params: {
            path: { id },
            query: { follow: params.follow === true ? 'true' : 'false' },
          },
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
  }

  async spamAssassinCheck(id: string, options?: CallOptions): Promise<MailpitSpamAssassinCheck> {
    this.validateId(id, 'spamAssassinCheck');
    await this.requireCapability('spamAssassin', 'spamAssassinCheck');
    return this.request<MailpitSpamAssassinCheck>(
      'spamAssassinCheck',
      async () => {
        const result = await this.client.GET('/api/v1/message/{id}/sa-check', {
          ...this.init(options),
          params: { path: { id } },
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
  }

  async rspamdCheck(id: string, options?: CallOptions): Promise<MailpitRspamdCheck> {
    this.validateId(id, 'rspamdCheck');
    await this.requireCapability('rspamd', 'rspamdCheck');
    return this.request<MailpitRspamdCheck>(
      'rspamdCheck',
      async () => {
        const result = await this.client.GET('/api/v1/message/{id}/rspamd-check', {
          ...this.init(options),
          params: { path: { id } },
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
  }

  async release(id: string, to: string[], options?: CallOptions): Promise<void> {
    this.validateId(id, 'release');
    this.validateEmailList(to, 'release');
    await this.assertWritable('release');
    await this.requireCapability('relay', 'release');

    await this.request<string>(
      'release',
      async () => {
        const result = await this.client.POST('/api/v1/message/{id}/release', {
          ...this.init(options),
          params: { path: { id } },
          body: { To: to },
          parseAs: 'text',
        });
        return result as unknown as AnyFetchResponse;
      },
      { messageScoped: true },
    );
  }

  async getChaos(options?: CallOptions): Promise<MailpitChaos> {
    await this.requireCapability('chaos', 'getChaos');
    return this.request<MailpitChaos>('getChaos', async () => {
      const result = await this.client.GET('/api/v1/chaos', this.init(options));
      return result as unknown as AnyFetchResponse;
    });
  }

  async setChaos(triggers: MailpitChaos, options?: CallOptions): Promise<MailpitChaos> {
    await this.assertWritable('setChaos');
    await this.requireCapability('chaos', 'setChaos');
    return this.request<MailpitChaos>('setChaos', async () => {
      const result = await this.client.PUT('/api/v1/chaos', {
        ...this.init(options),
        body: triggers,
      });
      return result as unknown as AnyFetchResponse;
    });
  }
}
