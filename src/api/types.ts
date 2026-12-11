import type { components, operations } from './types.gen'

type Schemas = components['schemas']

export type MailpitAddress = Required<Schemas['Address']>

export type MailpitAttachmentChecksums = Required<Schemas['AttachmentChecksums']>

export type MailpitAttachment = Required<
  Pick<Schemas['Attachment'], 'PartID' | 'FileName' | 'ContentType' | 'ContentID' | 'Size'>
> & {
  Checksums: MailpitAttachmentChecksums
}

export type MailpitMessageSummary = Omit<
  Required<Schemas['MessageSummary']>,
  'From' | 'To' | 'Cc' | 'Bcc' | 'ReplyTo'
> & {
  From: MailpitAddress
  To: MailpitAddress[]
  Cc: MailpitAddress[] | null
  Bcc: MailpitAddress[] | null
  ReplyTo: MailpitAddress[]
}

export type MailpitListResponse = Omit<Required<Schemas['MessagesSummary']>, 'messages'> & {
  messages: MailpitMessageSummary[]
}

export type MailpitMessageDetail = Omit<
  Required<Schemas['Message']>,
  'From' | 'To' | 'Cc' | 'Bcc' | 'ReplyTo' | 'Inline' | 'Attachments' | 'ListUnsubscribe'
> & {
  From: MailpitAddress
  To: MailpitAddress[]
  Cc: MailpitAddress[]
  Bcc: MailpitAddress[]
  ReplyTo: MailpitAddress[]
  Inline: MailpitAttachment[]
  Attachments: MailpitAttachment[]
  ListUnsubscribe: Required<Schemas['ListUnsubscribe']>
}

export type MailpitInfo = Omit<Required<Schemas['AppInformation']>, 'RuntimeStats' | 'Tags'> & {
  RuntimeStats: Required<Schemas['RuntimeStats']>
  Tags: Record<string, number>
}

export type MailpitWebUiConfig = Omit<
  Required<Schemas['WebUIConfiguration']>,
  'MessageRelay'
> & {
  MessageRelay: Required<Schemas['WebUIMessageRelay']>
}

export type MailpitHeaders =
  operations['GetHeadersParams']['responses'][200]['content']['application/json']

export type MailpitHtmlCheckResult = Required<Schemas['HTMLCheckResult']>

export type MailpitHtmlCheckScore = Required<Schemas['HTMLCheckScore']>

export type MailpitHtmlCheckTotal = Required<Schemas['HTMLCheckTotal']>

export type MailpitHtmlCheckWarning = Omit<
  Required<Schemas['HTMLCheckWarning']>,
  'Results' | 'Score' | 'NotesByNumber'
> & {
  Results: MailpitHtmlCheckResult[]
  Score: MailpitHtmlCheckScore
  NotesByNumber: Record<string, string>
}

export type MailpitHtmlCheck = Omit<
  Required<Schemas['HTMLCheckResponse']>,
  'Platforms' | 'Total' | 'Warnings'
> & {
  Platforms: Record<string, string[]>
  Total: MailpitHtmlCheckTotal
  Warnings: MailpitHtmlCheckWarning[]
}

export type MailpitLink = Required<Schemas['Link']>

export type MailpitLinkCheck = Omit<
  Required<Schemas['LinkCheckResponse']>,
  'Links'
> & {
  Links: MailpitLink[]
}

export type MailpitSpamRule = Required<Schemas['Rule']>

export type MailpitSpamCheck = Omit<
  Required<Schemas['SpamAssassinResponse']>,
  'Rules'
> & {
  Rules: MailpitSpamRule[]
}

export type MailpitRspamdRule = Required<Schemas['RspamdRule']>

export type MailpitRspamdCheck = Omit<
  Required<Schemas['RspamdResponse']>,
  'Rules'
> & {
  Rules: MailpitRspamdRule[]
}

export type MailpitSendRequest = Schemas['SendRequest']

export type MailpitSendResponse = Schemas['SendResponse']

/**
 * Normalized Chaos trigger. Mailpit always serializes `ErrorCode` and
 * `Probability`; `Required` keeps that contract explicit on our side.
 */
export type ChaosTrigger = Required<Schemas['ChaosTrigger']>

export type ChaosTriggers = Required<
  Pick<Schemas['ChaosTriggers'], 'Sender' | 'Recipient' | 'Authentication'>
>
