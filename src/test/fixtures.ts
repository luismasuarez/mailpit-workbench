import type {
  ChaosTriggers,
  MailpitAttachment,
  MailpitHeaders,
  MailpitHtmlCheck,
  MailpitInfo,
  MailpitLinkCheck,
  MailpitListResponse,
  MailpitMessageDetail,
  MailpitMessageSummary,
  MailpitRspamdCheck,
  MailpitSpamCheck,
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

export function makeChaos(
  overrides: Partial<ChaosTriggers> = {},
): ChaosTriggers {
  return {
    Sender: { ErrorCode: 451, Probability: 0 },
    Recipient: { ErrorCode: 451, Probability: 0 },
    Authentication: { ErrorCode: 535, Probability: 0 },
    ...overrides,
  }
}

export function makeHtmlCheck(
  overrides: Partial<MailpitHtmlCheck> = {},
): MailpitHtmlCheck {
  return {
    Platforms: {
      windows: ['outlook'],
      macos: ['apple-mail'],
    },
    Total: {
      Tests: 10,
      Nodes: 2,
      Supported: 50,
      Partial: 25,
      Unsupported: 25,
    },
    Warnings: [
      {
        Slug: 'css-color',
        Title: 'CSS color',
        Description: 'Color support in email clients.',
        URL: 'https://www.caniemail.com/features/css-color/',
        Category: 'css',
        Tags: [],
        Keywords: '',
        NotesByNumber: {},
        Score: {
          Found: 2,
          Supported: 50,
          Partial: 0,
          Unsupported: 50,
        },
        Results: [
          {
            Name: 'Outlook Windows',
            Platform: 'windows',
            Family: 'outlook',
            Version: '2019',
            Support: 'yes',
            NoteNumber: '',
          },
          {
            Name: 'Apple Mail macOS',
            Platform: 'macos',
            Family: 'apple-mail',
            Version: '15',
            Support: 'no',
            NoteNumber: '',
          },
        ],
      },
    ],
    ...overrides,
  }
}

export function makeLinkCheck(
  overrides: Partial<MailpitLinkCheck> = {},
): MailpitLinkCheck {
  return {
    Errors: 2,
    Links: [
      {
        URL: 'https://ok.test/',
        StatusCode: 200,
        Status: 'OK',
      },
      {
        URL: 'https://redirect.test/',
        StatusCode: 301,
        Status: 'Moved Permanently',
      },
      {
        URL: 'https://missing.test/',
        StatusCode: 404,
        Status: 'Not Found',
      },
      {
        URL: 'https://slow.test/',
        StatusCode: 0,
        Status: 'context deadline exceeded',
      },
    ],
    ...overrides,
  }
}

export function makeSpamCheck(
  overrides: Partial<MailpitSpamCheck> = {},
): MailpitSpamCheck {
  return {
    Error: '',
    IsSpam: true,
    Score: 7.2,
    Threshold: 5,
    Rules: [
      { Name: 'LOW_SCORE', Score: 1.2, Description: 'Minor signal.' },
      { Name: 'SPAM_SUBJECT', Score: 4.5, Description: 'Spammy subject.' },
      { Name: 'HAM_RULE', Score: -1, Description: 'Reduces the score.' },
    ],
    ...overrides,
  }
}

export function makeRspamdCheck(
  overrides: Partial<MailpitRspamdCheck> = {},
): MailpitRspamdCheck {
  return {
    Error: '',
    IsSpam: true,
    Score: 6.5,
    Threshold: 5,
    Action: 'add header',
    Rules: [
      { Name: 'RSPAMD_SUBJECT', Score: 4, Description: 'Spammy subject.' },
      { Name: 'RSPAMD_LINK', Score: 2.5, Description: 'Suspicious link.' },
    ],
    ...overrides,
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}
