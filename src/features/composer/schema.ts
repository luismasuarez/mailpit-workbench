import { z } from 'zod'
import type { MailpitSendRequest } from '@/api/types'
import { isProjectTag } from '@/lib/tags'

export const MAX_MESSAGE_TAGS = 100
export const EMAIL_ERROR = 'Introduce un email válido.'
export const PROJECT_TAG_FIELD_ERROR =
  'Los tags de proyecto (wb.project.*) se eligen en el campo Proyecto.'

export const HEADER_KEY_REQUIRED = 'Introduce la clave del header.'
export const HEADER_KEY_INVALID =
  'La clave solo admite ASCII imprimible (33–126) y no puede contener «:».'
export const HEADER_VALUE_REQUIRED = 'Introduce un valor para el header.'
export const CONTENT_ID_REQUIRED = 'Introduce un ContentID para el adjunto inline.'

/** Headers controlled by the Send API; they cannot be overridden. */
export const RESTRICTED_HEADER_KEYS = [
  'To',
  'From',
  'Cc',
  'Bcc',
  'Reply-To',
  'Date',
  'Subject',
  'Content-Type',
  'Mime-Version',
  'X-Tags',
] as const

// RFC 5322 field-name: printable US-ASCII except colon (33-57 / 59-126).
const HEADER_KEY_PATTERN = /^[\x21-\x39\x3B-\x7E]+$/

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Introduce un email.')
  .pipe(z.email(EMAIL_ERROR))

export interface HeaderRow {
  key: string
  value: string
}

export interface HeaderRowError {
  key?: string
  value?: string
}

export type HeaderRowErrorMap = Partial<Record<number, HeaderRowError>>

export interface ComposerAttachment {
  id: string
  name: string
  contentType: string
  size: number
  /** FileReader data URL, including the `data:<type>;base64,` prefix. */
  content: string
  inline: boolean
  contentId: string
}

export interface MessageFormValues {
  from: string
  to: string[]
  cc: string[]
  bcc: string[]
  replyTo: string[]
  subject: string
  text: string
  html: string
  project: string
  tags: string[]
  headers: HeaderRow[]
  attachments: ComposerAttachment[]
}

export function createEmptyMessageForm(projectTag = ''): MessageFormValues {
  return {
    from: '',
    to: [],
    cc: [],
    bcc: [],
    replyTo: [],
    subject: '',
    text: '',
    html: '',
    project: projectTag,
    tags: [],
    headers: [],
    attachments: [],
  }
}

export function isValidEmail(value: string): boolean {
  return emailSchema.safeParse(value).success
}

export function hasRecipient(values: Pick<MessageFormValues, 'to' | 'cc' | 'bcc'>): boolean {
  return [...values.to, ...values.cc, ...values.bcc].some((email) => email.trim().length > 0)
}

/**
 * Explains why a header cannot be set. The comparison is case-insensitive and
 * includes `Date` and `X-Tags`, which the Send API owns even though it has no
 * section of its own.
 */
export function restrictedHeaderMessage(key: string): string | null {
  const name = key.trim()

  switch (name.toLowerCase()) {
    case 'to':
    case 'from':
    case 'cc':
    case 'bcc':
    case 'reply-to':
      return `«${name}» se edita en Destinatarios; Mailpit no permite sobrescribirlo.`
    case 'subject':
      return `«${name}» se edita en Contenido; Mailpit no permite sobrescribirlo.`
    case 'x-tags':
      return '«X-Tags» se edita en Metadatos › Otros tags; Mailpit no permite sobrescribirlo.'
    case 'date':
      return 'Mailpit asigna «Date» al crear el mensaje; no se puede definir.'
    case 'content-type':
      return 'Mailpit genera «Content-Type» al crear el mensaje; no se puede definir.'
    case 'mime-version':
      return 'Mailpit genera «Mime-Version» al crear el mensaje; no se puede definir.'
    default:
      return null
  }
}

export function duplicateHeaderMessage(key: string): string {
  return `El header «${key}» está duplicado.`
}

/**
 * Per-row errors shared by the RHF schema and the inline UI. A row with both
 * fields blank is ignored; a partially filled row must be complete.
 */
export function validateHeaderRows(rows: readonly HeaderRow[]): HeaderRowErrorMap {
  const errors: HeaderRowErrorMap = {}
  const seen = new Set<string>()

  rows.forEach((row, index) => {
    const key = row.key.trim()
    const value = row.value.trim()
    if (!key && !value) return

    const error: HeaderRowError = {}

    if (!key) {
      error.key = HEADER_KEY_REQUIRED
    } else {
      const restricted = restrictedHeaderMessage(key)
      if (restricted) {
        error.key = restricted
      } else if (!HEADER_KEY_PATTERN.test(key)) {
        error.key = HEADER_KEY_INVALID
      } else {
        const normalized = key.toLowerCase()
        if (seen.has(normalized)) {
          error.key = duplicateHeaderMessage(key)
        } else {
          seen.add(normalized)
        }
      }
    }

    if (!value) error.value = HEADER_VALUE_REQUIRED
    if (error.key || error.value) errors[index] = error
  })

  return errors
}

export function isImageContentType(contentType: string): boolean {
  return contentType.toLowerCase().startsWith('image/')
}

/** Builds a simple, editable `cid` token from a file name. */
export function contentIdFromFileName(name: string): string {
  const withoutExtension = name.replace(/\.[^.]+$/, '')
  const slug = withoutExtension
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()

  return slug || 'adjunto'
}

export function totalAttachmentSize(attachments: readonly ComposerAttachment[]): number {
  return attachments.reduce((total, attachment) => total + attachment.size, 0)
}

export function buildHeadersObject(
  rows: readonly HeaderRow[],
): Record<string, string> | undefined {
  const headers = new Map<string, string>()
  const seen = new Set<string>()

  for (const row of rows) {
    const key = row.key.trim()
    const value = row.value.trim()
    if (!key || !value) continue
    if (restrictedHeaderMessage(key)) continue
    if (!HEADER_KEY_PATTERN.test(key)) continue

    const normalized = key.toLowerCase()
    if (seen.has(normalized)) continue
    seen.add(normalized)
    headers.set(key, value)
  }

  return headers.size > 0 ? Object.fromEntries(headers) : undefined
}

const attachmentSchema = z
  .object({
    id: z.string(),
    name: z.string().trim().min(1),
    contentType: z.string(),
    size: z.number().min(0),
    content: z.string().min(1),
    inline: z.boolean(),
    contentId: z.string(),
  })
  .superRefine((attachment, context) => {
    if (
      attachment.inline &&
      isImageContentType(attachment.contentType) &&
      !attachment.contentId.trim()
    ) {
      context.addIssue({
        code: 'custom',
        path: ['contentId'],
        message: CONTENT_ID_REQUIRED,
      })
    }
  })

export function createMessageSchema(projectTags: readonly string[]) {
  const knownProjects = new Set(projectTags)

  return z
    .object({
      from: emailSchema,
      to: z.array(emailSchema),
      cc: z.array(emailSchema),
      bcc: z.array(emailSchema),
      replyTo: z.array(emailSchema),
      subject: z.string(),
      text: z.string(),
      html: z.string(),
      project: z
        .string()
        .refine(
          (value) => value === '' || knownProjects.has(value),
          'Selecciona un proyecto existente.',
        ),
      tags: z
        .array(z.string())
        .refine(
          (tags) => tags.every((tag) => !isProjectTag(tag)),
          PROJECT_TAG_FIELD_ERROR,
        ),
      headers: z.array(z.object({ key: z.string(), value: z.string() })),
      attachments: z.array(attachmentSchema),
    })
    .superRefine((values, context) => {
      if (!hasRecipient(values)) {
        context.addIssue({
          code: 'custom',
          path: ['to'],
          message: 'Añade al menos un destinatario.',
        })
      }

      if (!values.text.trim() && !values.html.trim()) {
        context.addIssue({
          code: 'custom',
          path: ['text'],
          message: 'Escribe el texto o el HTML del mensaje.',
        })
      }

      const totalTags = values.tags.length + (values.project ? 1 : 0)
      if (totalTags > MAX_MESSAGE_TAGS) {
        context.addIssue({
          code: 'custom',
          path: ['tags'],
          message: `Máximo ${MAX_MESSAGE_TAGS} tags por mensaje.`,
        })
      }

      for (const [index, error] of Object.entries(validateHeaderRows(values.headers))) {
        if (!error) continue
        if (error.key) {
          context.addIssue({
            code: 'custom',
            path: ['headers', Number(index), 'key'],
            message: error.key,
          })
        }
        if (error.value) {
          context.addIssue({
            code: 'custom',
            path: ['headers', Number(index), 'value'],
            message: error.value,
          })
        }
      }
    })
}

function sendAddresses(emails: string[]): { Email: string }[] {
  return emails.map((email) => ({ Email: email.trim() }))
}

function sendAttachments(
  attachments: readonly ComposerAttachment[],
): NonNullable<MailpitSendRequest['Attachments']> {
  return attachments.flatMap((attachment) => {
    const filename = attachment.name.trim()
    if (!filename || !attachment.content) return []

    const contentId = attachment.contentId.trim()
    const inline =
      attachment.inline &&
      isImageContentType(attachment.contentType) &&
      contentId.length > 0

    return [
      {
        Filename: filename,
        ContentType: attachment.contentType,
        Content: attachment.content,
        ...(inline ? { ContentID: contentId } : {}),
      },
    ]
  })
}

/**
 * Maps the validated form to the Send API contract. Empty optional fields are
 * omitted. `Headers` and `Attachments` are only sent when they have content;
 * `Date` is never sent because the Send API does not accept it.
 */
export function buildSendRequest(values: MessageFormValues): MailpitSendRequest {
  const request: MailpitSendRequest = {
    From: { Email: values.from.trim() },
  }

  const to = sendAddresses(values.to)
  if (to.length > 0) request.To = to

  const cc = sendAddresses(values.cc)
  if (cc.length > 0) request.Cc = cc

  const bcc = values.bcc.map((email) => email.trim()).filter(Boolean)
  if (bcc.length > 0) request.Bcc = bcc

  const replyTo = sendAddresses(values.replyTo)
  if (replyTo.length > 0) request.ReplyTo = replyTo

  const subject = values.subject.trim()
  if (subject) request.Subject = subject

  if (values.text.trim()) request.Text = values.text
  if (values.html.trim()) request.HTML = values.html

  const tags = [
    ...(values.project ? [values.project] : []),
    ...values.tags.map((tag) => tag.trim()).filter(Boolean),
  ]
  if (tags.length > 0) request.Tags = tags

  const headers = buildHeadersObject(values.headers)
  if (headers) request.Headers = headers

  const attachments = sendAttachments(values.attachments)
  if (attachments.length > 0) request.Attachments = attachments

  return request
}
