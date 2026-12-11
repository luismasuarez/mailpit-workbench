import type { components } from './types.gen'
import { jsonBody, request, requestText, requestVoid } from './http'
import type {
  MailpitAddress,
  MailpitAttachment,
  MailpitHeaders,
  MailpitListResponse,
  MailpitMessageDetail,
  MailpitMessageSummary,
} from './types'

type Schemas = components['schemas']

function toAddress(raw: Schemas['Address'] | undefined): MailpitAddress {
  return {
    Name: raw?.Name ?? '',
    Address: raw?.Address ?? '',
  }
}

function toAttachment(raw: Schemas['Attachment']): MailpitAttachment {
  return {
    PartID: raw.PartID ?? '',
    FileName: raw.FileName ?? '',
    ContentType: raw.ContentType ?? '',
    ContentID: raw.ContentID ?? '',
    Size: raw.Size ?? 0,
    Checksums: {
      MD5: raw.Checksums?.MD5 ?? '',
      SHA1: raw.Checksums?.SHA1 ?? '',
      SHA256: raw.Checksums?.SHA256 ?? '',
    },
  }
}

function toMessageSummary(raw: Schemas['MessageSummary']): MailpitMessageSummary {
  return {
    ID: raw.ID ?? '',
    MessageID: raw.MessageID ?? '',
    Read: raw.Read ?? false,
    From: toAddress(raw.From),
    To: raw.To?.map(toAddress) ?? [],
    Cc: raw.Cc?.map(toAddress) ?? null,
    Bcc: raw.Bcc?.map(toAddress) ?? null,
    ReplyTo: raw.ReplyTo?.map(toAddress) ?? [],
    Subject: raw.Subject ?? '',
    Created: raw.Created ?? '',
    Username: raw.Username ?? '',
    Tags: raw.Tags ?? [],
    Size: raw.Size ?? 0,
    Attachments: raw.Attachments ?? 0,
    Snippet: raw.Snippet ?? '',
  }
}

function toMessageDetail(raw: Schemas['Message']): MailpitMessageDetail {
  return {
    ID: raw.ID ?? '',
    MessageID: raw.MessageID ?? '',
    From: toAddress(raw.From),
    To: raw.To?.map(toAddress) ?? [],
    Cc: raw.Cc?.map(toAddress) ?? [],
    Bcc: raw.Bcc?.map(toAddress) ?? [],
    ReplyTo: raw.ReplyTo?.map(toAddress) ?? [],
    ReturnPath: raw.ReturnPath ?? '',
    Subject: raw.Subject ?? '',
    Date: raw.Date ?? '',
    Tags: raw.Tags ?? [],
    Username: raw.Username ?? '',
    Text: raw.Text ?? '',
    HTML: raw.HTML ?? '',
    Size: raw.Size ?? 0,
    Inline: raw.Inline?.map(toAttachment) ?? [],
    Attachments: raw.Attachments?.map(toAttachment) ?? [],
    ListUnsubscribe: {
      Header: raw.ListUnsubscribe?.Header ?? '',
      Links: raw.ListUnsubscribe?.Links ?? [],
      Errors: raw.ListUnsubscribe?.Errors ?? '',
      HeaderPost: raw.ListUnsubscribe?.HeaderPost ?? '',
    },
  }
}

function toListResponse(raw: Schemas['MessagesSummary']): MailpitListResponse {
  return {
    total: raw.total ?? 0,
    unread: raw.unread ?? 0,
    messages_count: raw.messages_count ?? raw.total ?? 0,
    messages_unread: raw.messages_unread ?? raw.unread ?? 0,
    start: raw.start ?? 0,
    tags: raw.tags ?? [],
    messages: raw.messages?.map(toMessageSummary) ?? [],
  }
}

export function listMessages(limit = 50, signal?: AbortSignal): Promise<MailpitListResponse> {
  return request<Schemas['MessagesSummary']>(
    `/api/v1/messages?start=0&limit=${limit}`,
    signal ? { signal } : undefined,
  ).then(toListResponse)
}

export function searchMessages(
  query: string,
  limit = 50,
  timeZone = 'UTC',
  signal?: AbortSignal,
): Promise<MailpitListResponse> {
  const params = new URLSearchParams({
    query,
    start: '0',
    limit: String(limit),
    tz: timeZone,
  })
  return request<Schemas['MessagesSummary']>(
    `/api/v1/search?${params.toString()}`,
    signal ? { signal } : undefined,
  ).then(toListResponse)
}

export function getMessage(id: string, signal?: AbortSignal): Promise<MailpitMessageDetail> {
  return request<Schemas['Message']>(
    `/api/v1/message/${encodeURIComponent(id)}`,
    signal ? { signal } : undefined,
  ).then(toMessageDetail)
}

export function getHeaders(id: string, signal?: AbortSignal): Promise<MailpitHeaders> {
  return request<MailpitHeaders>(
    `/api/v1/message/${encodeURIComponent(id)}/headers`,
    signal ? { signal } : undefined,
  )
}

export function getRawMessage(id: string, signal?: AbortSignal): Promise<string> {
  return requestText(
    `/api/v1/message/${encodeURIComponent(id)}/raw`,
    signal ? { signal } : undefined,
  )
}

/** Text body as rendered by Mailpit, not the raw MIME text part. */
export function getMessageText(id: string, signal?: AbortSignal): Promise<string> {
  return requestText(
    `/view/${encodeURIComponent(id)}.txt`,
    signal ? { signal } : undefined,
  )
}

export function setRead(ids: string[], read: boolean): Promise<void> {
  return requestVoid('/api/v1/messages', {
    method: 'PUT',
    ...jsonBody({ IDs: ids, Read: read }),
  })
}

export function deleteMessages(ids: string[]): Promise<void> {
  return requestVoid('/api/v1/messages', {
    method: 'DELETE',
    ...jsonBody({ IDs: ids }),
  })
}

/** Deletes every stored message. Use only from an explicit destructive confirmation. */
export function deleteAllMessages(): Promise<void> {
  return requestVoid('/api/v1/messages', {
    method: 'DELETE',
    ...jsonBody({ IDs: [] }),
  })
}

/**
 * Deletes the messages matching a Mailpit search. This is the safe bulk path
 * for a tag/project scope: it never widens beyond the query.
 */
export function deleteMessagesBySearch(query: string, timeZone = 'UTC'): Promise<void> {
  const params = new URLSearchParams({ query, tz: timeZone })
  return requestVoid(`/api/v1/search?${params.toString()}`, { method: 'DELETE' })
}

/**
 * Marks the whole mailbox, or the messages matching `search`, as read/unread.
 * Mailpit treats an empty `IDs` array plus no `Search` as "all messages".
 */
export function markAllRead(
  read = true,
  search?: string,
  timeZone = 'UTC',
): Promise<void> {
  const params = new URLSearchParams({ tz: timeZone })
  const body: { Read: boolean; Search?: string } = { Read: read }
  if (search) body.Search = search
  return requestVoid(`/api/v1/messages?${params.toString()}`, {
    method: 'PUT',
    ...jsonBody(body),
  })
}
