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
