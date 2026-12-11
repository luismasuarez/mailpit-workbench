import type {
  MailpitAttachment,
  MailpitHeaders,
  MailpitInfo,
  MailpitListResponse,
  MailpitMessageDetail,
  MailpitMessageSummary,
  MailpitWebUiConfig,
} from '@/api/types'

export function makeSummary(
  overrides: Partial<MailpitMessageSummary> = {},
): MailpitMessageSummary {
  return {
    ID: 'msg-1',
    MessageID: 'message-1@test',
    Read: false,
    From: { Name: 'Remitente', Address: 'from@test.local' },
    To: [{ Name: '', Address: 'to@test.local' }],
    Cc: null,
    Bcc: null,
    ReplyTo: [],
    Subject: 'Mensaje de prueba',
    Created: '2026-12-10T10:00:00Z',
    Username: '',
    Tags: [],
    Size: 128,
    Attachments: 0,
    Snippet: 'Cuerpo del mensaje de prueba.',
    ...overrides,
  }
}

export function makeList(overrides: Partial<MailpitListResponse> = {}): MailpitListResponse {
  const messages = overrides.messages ?? [makeSummary()]
  return {
    total: messages.length,
    unread: 0,
    messages_count: messages.length,
    messages_unread: 0,
    start: 0,
    tags: [],
    messages,
    ...overrides,
  }
}

export function makeInfo(overrides: Partial<MailpitInfo> = {}): MailpitInfo {
  return {
    Version: 'v1.34.1',
    LatestVersion: 'v1.34.1',
    Database: '/tmp/mailpit.db',
    DatabaseSize: 1024,
    Messages: 1,
    Unread: 0,
    Tags: {},
    RuntimeStats: {
      Uptime: 1,
      Memory: 1024,
      MessagesDeleted: 0,
      SMTPAccepted: 1,
      SMTPAcceptedSize: 128,
      SMTPRejected: 0,
      SMTPIgnored: 0,
    },
    ...overrides,
  }
}

export function makeAttachment(
  overrides: Partial<MailpitAttachment> = {},
): MailpitAttachment {
  return {
    PartID: '2',
    FileName: 'foto.png',
    ContentType: 'image/png',
    ContentID: '',
    Size: 2048,
    Checksums: { MD5: '', SHA1: '', SHA256: '' },
    ...overrides,
  }
}

export function makeDetail(
  overrides: Partial<MailpitMessageDetail> = {},
): MailpitMessageDetail {
  return {
    ID: 'msg-1',
    MessageID: 'message-1@test',
    From: { Name: 'Remitente', Address: 'from@test.local' },
    To: [{ Name: '', Address: 'to@test.local' }],
    Cc: [],
    Bcc: [],
    ReplyTo: [],
    ReturnPath: 'from@test.local',
    Subject: 'Mensaje de prueba',
    Date: '2026-12-10T10:00:00Z',
    Tags: [],
    Username: '',
    Text: 'Cuerpo del mensaje de prueba.',
    HTML: '<p>Cuerpo del mensaje de prueba.</p>',
    Size: 128,
    Inline: [],
    Attachments: [],
    ListUnsubscribe: { Header: '', Links: [], Errors: '', HeaderPost: '' },
    ...overrides,
  }
}

export const headersFixture: MailpitHeaders = {
  'Content-Type': ['text/plain; charset=utf-8'],
  From: ['from@test.local'],
  Subject: ['Mensaje de prueba'],
}

export function makeWebUi(
  overrides: Partial<MailpitWebUiConfig> = {},
): MailpitWebUiConfig {
  return {
    Label: 'Local Mailpit',
    SpamAssassin: false,
    Rspamd: false,
    ChaosEnabled: false,
    DuplicatesIgnored: false,
    HideDeleteAllButton: false,
    MessageRelay: {
      Enabled: false,
      SMTPServer: '',
      ReturnPath: '',
      AllowedRecipients: '',
      BlockedRecipients: '',
      OverrideFrom: '',
      PreserveMessageIDs: false,
    },
    ...overrides,
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}
