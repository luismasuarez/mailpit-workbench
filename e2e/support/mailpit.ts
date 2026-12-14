import { expect, type APIRequestContext } from '@playwright/test'

export const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://127.0.0.1:8025'

/** Fails fast with a clear message when Mailpit is not running locally. */
async function assertOk(response: Awaited<ReturnType<APIRequestContext['get']>>, context: string) {
  if (!response.ok()) {
    throw new Error(
      `${context} failed with HTTP ${response.status()}: ${await response.text()}`,
    )
  }
}

export interface SendAttachment {
  filename: string
  /** Base64-encoded file content. */
  content: string
  contentType?: string
}

export interface SeedMessageInput {
  subject: string
  text?: string
  html?: string
  from?: string
  fromName?: string
  to?: string
  tags?: string[]
  headers?: Record<string, string>
  attachments?: SendAttachment[]
}

export interface SeededMessage {
  id: string
  subject: string
  projectTag: string
  tags: string[]
}

export interface MailpitAddress {
  Name: string
  Address: string
}

export interface MailpitMessageSummary {
  ID: string
  Subject: string
  Tags: string[]
  To: MailpitAddress[]
  From: MailpitAddress
  Read: boolean
}

export interface MailpitMessageDetail extends MailpitMessageSummary {
  Text: string
  HTML: string
}

export interface MailpitSearchResponse {
  total: number
  messages_count: number
  messages: MailpitMessageSummary[]
}

export interface MailpitWebUiConfig {
  MessageRelay: {
    Enabled: boolean
    SMTPServer: string
  }
}

export interface MailpitApi {
  seed(projectTag: string, input: SeedMessageInput): Promise<SeededMessage>
  search(query: string): Promise<MailpitSearchResponse>
  getMessage(id: string): Promise<MailpitMessageDetail>
  getWebUi(): Promise<MailpitWebUiConfig>
  deleteByQuery(query: string): Promise<void>
  deleteByTag(tag: string): Promise<void>
}

/**
 * `baseUrl` defaults to `MAILPIT_URL` so existing specs keep working; the relay
 * spec uses it to talk to the source and the sink instance separately.
 */
export function createMailpitApi(
  request: APIRequestContext,
  baseUrl: string = MAILPIT_URL,
): MailpitApi {
  return {
    async seed(projectTag, input) {
      const tags = [projectTag, ...(input.tags ?? [])]
      const response = await request.post(`${baseUrl}/api/v1/send`, {
        data: {
          From: {
            Email: input.from ?? 'e2e-sender@example.test',
            Name: input.fromName ?? 'E2E Sender',
          },
          To: [{ Email: input.to ?? 'e2e-recipient@example.test' }],
          Subject: input.subject,
          Text: input.text ?? `Body for ${input.subject}`,
          ...(input.html ? { HTML: input.html } : {}),
          Tags: tags,
          ...(input.headers ? { Headers: input.headers } : {}),
          ...(input.attachments
            ? {
                Attachments: input.attachments.map((attachment) => ({
                  Filename: attachment.filename,
                  Content: attachment.content,
                  ...(attachment.contentType
                    ? { ContentType: attachment.contentType }
                    : {}),
                })),
              }
            : {}),
        },
      })

      await assertOk(response, 'Seeding a Mailpit message')

      const body = (await response.json()) as { ID?: string }
      if (!body.ID) throw new Error('Mailpit did not return a message ID')

      return {
        id: body.ID,
        subject: input.subject,
        projectTag,
        tags,
      }
    },

    async search(query) {
      const response = await request.get(
        `${baseUrl}/api/v1/search?${new URLSearchParams({ query, tz: 'UTC' }).toString()}`,
      )
      await assertOk(response, `Searching Mailpit for "${query}"`)
      return (await response.json()) as MailpitSearchResponse
    },

    async getMessage(id) {
      const response = await request.get(
        `${baseUrl}/api/v1/message/${encodeURIComponent(id)}`,
      )
      await assertOk(response, `Fetching Mailpit message ${id}`)
      return (await response.json()) as MailpitMessageDetail
    },

    async getWebUi() {
      const response = await request.get(`${baseUrl}/api/v1/webui`)
      await assertOk(response, 'Fetching the Mailpit WebUI configuration')
      const config = (await response.json()) as Partial<MailpitWebUiConfig>
      return {
        MessageRelay: {
          Enabled: config.MessageRelay?.Enabled ?? false,
          SMTPServer: config.MessageRelay?.SMTPServer ?? '',
        },
      }
    },

    async deleteByQuery(query) {
      const response = await request.delete(
        `${baseUrl}/api/v1/search?${new URLSearchParams({ query }).toString()}`,
      )
      await assertOk(response, `Deleting messages matching "${query}"`)
    },

    async deleteByTag(tag) {
      const query = new URLSearchParams({ query: `tag:${tag}` })
      const response = await request.delete(
        `${baseUrl}/api/v1/search?${query.toString()}`,
      )
      await assertOk(response, `Deleting messages tagged ${tag}`)
    },
  }
}

/** Mailpit's own `tagLabel`: `wb.project.e2e-abc` -> `E2e Abc`. */
export function projectLabel(tag: string): string {
  const base = tag.replace(/^wb\.project\./, '')
  return base
    .replace(/[-_]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The summary row is the only stable, state-independent message anchor. */
export function messageRow(page: import('@playwright/test').Page, subject: string) {
  return page.locator('.wb-message-row').filter({ hasText: subject })
}

export async function expectNoMessageRow(
  page: import('@playwright/test').Page,
  subject: string,
) {
  await expect(messageRow(page, subject)).toHaveCount(0)
}
