import { request } from './http'
import type { components } from './types.gen'
import type {
  MailpitHtmlCheck,
  MailpitHtmlCheckResult,
  MailpitHtmlCheckScore,
  MailpitHtmlCheckTotal,
  MailpitHtmlCheckWarning,
  MailpitLink,
  MailpitLinkCheck,
  MailpitRspamdCheck,
  MailpitRspamdRule,
  MailpitSpamCheck,
  MailpitSpamRule,
} from './types'

type Schemas = components['schemas']

export type SpamCheckKind = 'spamassassin' | 'rspamd'

function number(value: number | undefined): number {
  return Number.isFinite(value) ? (value as number) : 0
}

function toHtmlScore(raw: Schemas['HTMLCheckScore'] | undefined): MailpitHtmlCheckScore {
  return {
    Found: number(raw?.Found),
    Partial: number(raw?.Partial),
    Supported: number(raw?.Supported),
    Unsupported: number(raw?.Unsupported),
  }
}

function toHtmlResult(raw: Schemas['HTMLCheckResult']): MailpitHtmlCheckResult {
  return {
    Family: raw.Family ?? '',
    Name: raw.Name ?? '',
    NoteNumber: raw.NoteNumber ?? '',
    Platform: raw.Platform ?? '',
    Support: raw.Support ?? '',
    Version: raw.Version ?? '',
  }
}

function toHtmlWarning(raw: Schemas['HTMLCheckWarning']): MailpitHtmlCheckWarning {
  return {
    Category: raw.Category ?? '',
    Description: raw.Description ?? '',
    Keywords: raw.Keywords ?? '',
    NotesByNumber: raw.NotesByNumber ?? {},
    Results: raw.Results?.map(toHtmlResult) ?? [],
    Score: toHtmlScore(raw.Score),
    Slug: raw.Slug ?? '',
    Tags: raw.Tags ?? [],
    Title: raw.Title ?? '',
    URL: raw.URL ?? '',
  }
}

function toHtmlTotal(raw: Schemas['HTMLCheckTotal'] | undefined): MailpitHtmlCheckTotal {
  return {
    Nodes: number(raw?.Nodes),
    Partial: number(raw?.Partial),
    Supported: number(raw?.Supported),
    Tests: number(raw?.Tests),
    Unsupported: number(raw?.Unsupported),
  }
}

function toHtmlCheck(raw: Schemas['HTMLCheckResponse']): MailpitHtmlCheck {
  return {
    Platforms: raw.Platforms ?? {},
    Total: toHtmlTotal(raw.Total),
    Warnings: raw.Warnings?.map(toHtmlWarning) ?? [],
  }
}

function toLink(raw: Schemas['Link']): MailpitLink {
  return {
    Status: raw.Status ?? '',
    StatusCode: number(raw.StatusCode),
    URL: raw.URL ?? '',
  }
}

function toLinkCheck(raw: Schemas['LinkCheckResponse']): MailpitLinkCheck {
  return {
    Errors: number(raw.Errors),
    Links: raw.Links?.map(toLink) ?? [],
  }
}

function toSpamRule(raw: Schemas['Rule']): MailpitSpamRule {
  return {
    Description: raw.Description ?? '',
    Name: raw.Name ?? '',
    Score: number(raw.Score),
  }
}

function toRspamdRule(raw: Schemas['RspamdRule']): MailpitRspamdRule {
  return {
    Description: raw.Description ?? '',
    Name: raw.Name ?? '',
    Score: number(raw.Score),
  }
}

function toSpamCheck(raw: Schemas['SpamAssassinResponse']): MailpitSpamCheck {
  return {
    Error: raw.Error ?? '',
    IsSpam: raw.IsSpam ?? false,
    Rules: raw.Rules?.map(toSpamRule) ?? [],
    Score: number(raw.Score),
    Threshold: number(raw.Threshold),
  }
}

function toRspamdCheck(raw: Schemas['RspamdResponse']): MailpitRspamdCheck {
  return {
    Action: raw.Action ?? '',
    Error: raw.Error ?? '',
    IsSpam: raw.IsSpam ?? false,
    Rules: raw.Rules?.map(toRspamdRule) ?? [],
    Score: number(raw.Score),
    Threshold: number(raw.Threshold),
  }
}

export function getHtmlCheck(id: string, signal?: AbortSignal): Promise<MailpitHtmlCheck> {
  return request<Schemas['HTMLCheckResponse']>(
    `/api/v1/message/${encodeURIComponent(id)}/html-check`,
    signal ? { signal } : undefined,
  ).then(toHtmlCheck)
}

export function getLinkCheck(
  id: string,
  follow: boolean,
  signal?: AbortSignal,
): Promise<MailpitLinkCheck> {
  const params = new URLSearchParams({ follow: follow ? 'true' : 'false' })
  return request<Schemas['LinkCheckResponse']>(
    `/api/v1/message/${encodeURIComponent(id)}/link-check?${params.toString()}`,
    signal ? { signal } : undefined,
  ).then(toLinkCheck)
}

export function getSaCheck(id: string, signal?: AbortSignal): Promise<MailpitSpamCheck> {
  return request<Schemas['SpamAssassinResponse']>(
    `/api/v1/message/${encodeURIComponent(id)}/sa-check`,
    signal ? { signal } : undefined,
  ).then(toSpamCheck)
}

export function getRspamdCheck(id: string, signal?: AbortSignal): Promise<MailpitRspamdCheck> {
  return request<Schemas['RspamdResponse']>(
    `/api/v1/message/${encodeURIComponent(id)}/rspamd-check`,
    signal ? { signal } : undefined,
  ).then(toRspamdCheck)
}
