export interface MailpitAddress {
  Name: string
  Address: string
}

export interface MailpitAttachment {
  PartID: string
  FileName: string
  ContentType: string
  ContentID: string
  Size: number
}

export interface MailpitMessageSummary {
  ID: string
  MessageID: string
  Read: boolean
  From: MailpitAddress
  To: MailpitAddress[]
  Cc: MailpitAddress[] | null
  Bcc: MailpitAddress[] | null
  ReplyTo: MailpitAddress[]
  Subject: string
  Created: string
  Username: string
  Tags: string[]
  Size: number
  Attachments: number
  Snippet: string
}

export interface MailpitListResponse {
  total: number
  unread: number
  messages_count: number
  messages_unread: number
  start: number
  tags: string[]
  messages: MailpitMessageSummary[]
}

export interface MailpitMessageDetail {
  ID: string
  MessageID: string
  From: MailpitAddress
  To: MailpitAddress[]
  Cc: MailpitAddress[]
  Bcc: MailpitAddress[]
  ReplyTo: MailpitAddress[]
  ReturnPath: string
  Subject: string
  Date: string
  Tags: string[]
  Username: string
  Text: string
  HTML: string
  Size: number
  Inline: MailpitAttachment[]
  Attachments: MailpitAttachment[]
  ListUnsubscribe: {
    Header: string
    Links: string[]
    Errors: string
    HeaderPost: string
  }
}

export type MailpitHeaders = Record<string, string[]>

export interface MailpitInfo {
  Version: string
  LatestVersion: string
  Database: string
  DatabaseSize: number
  Messages: number
  Unread: number
  Tags: Record<string, number>
  RuntimeStats: {
    Uptime: number
    Memory: number
    MessagesDeleted: number
    SMTPAccepted: number
    SMTPAcceptedSize: number
    SMTPRejected: number
    SMTPIgnored: number
  }
}

export class MailpitError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'MailpitError'
    this.status = status
  }
}

const configuredUiUrl = import.meta.env.VITE_MAILPIT_UI
export const MAILPIT_UI_URL =
  typeof configuredUiUrl === 'string' && configuredUiUrl.length > 0
    ? configuredUiUrl
    : 'http://127.0.0.1:8025'

async function readError(response: Response): Promise<string> {
  const text = await response.text().catch(() => '')
  return text.trim() || response.statusText || 'Mailpit devolvió un error.'
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init)
  if (!response.ok) {
    throw new MailpitError(response.status, await readError(response))
  }
  return (await response.json()) as T
}

async function requestVoid(path: string, init?: RequestInit): Promise<void> {
  const response = await fetch(path, init)
  if (!response.ok) {
    throw new MailpitError(response.status, await readError(response))
  }
}

function jsonBody(body: unknown): RequestInit {
  return {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}

export function listMessages(limit = 50): Promise<MailpitListResponse> {
  return request<MailpitListResponse>(`/api/v1/messages?start=0&limit=${limit}`)
}

export function searchMessages(query: string, limit = 50): Promise<MailpitListResponse> {
  const params = new URLSearchParams({
    query,
    start: '0',
    limit: String(limit),
    tz: 'UTC',
  })
  return request<MailpitListResponse>(`/api/v1/search?${params.toString()}`)
}

export function getMessage(id: string): Promise<MailpitMessageDetail> {
  return request<MailpitMessageDetail>(`/api/v1/message/${encodeURIComponent(id)}`)
}

export function getHeaders(id: string): Promise<MailpitHeaders> {
  return request<MailpitHeaders>(`/api/v1/message/${encodeURIComponent(id)}/headers`)
}

export function getInfo(): Promise<MailpitInfo> {
  return request<MailpitInfo>('/api/v1/info')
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

export function previewUrl(id: string): string {
  return `/view/${encodeURIComponent(id)}.html?embed=1`
}

export function rawUrl(id: string): string {
  return `/api/v1/message/${encodeURIComponent(id)}/raw`
}

export function attachmentUrl(id: string, partID: string): string {
  return `/api/v1/message/${encodeURIComponent(id)}/part/${encodeURIComponent(partID)}`
}

export function mailpitMessageUrl(id: string): string {
  return `${MAILPIT_UI_URL}/view/${encodeURIComponent(id)}.html`
}
