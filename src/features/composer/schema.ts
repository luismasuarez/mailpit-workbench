import { z } from 'zod'
import type { MailpitSendRequest } from '@/api/types'
import { isProjectTag } from '@/lib/tags'

export const MAX_MESSAGE_TAGS = 100
export const EMAIL_ERROR = 'Introduce un email válido.'
export const PROJECT_TAG_FIELD_ERROR =
  'Los tags de proyecto (wb.project.*) se eligen en el campo Proyecto.'

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Introduce un email.')
  .pipe(z.email(EMAIL_ERROR))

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
  }
}

export function isValidEmail(value: string): boolean {
  return emailSchema.safeParse(value).success
}

export function hasRecipient(values: Pick<MessageFormValues, 'to' | 'cc' | 'bcc'>): boolean {
  return [...values.to, ...values.cc, ...values.bcc].some((email) => email.trim().length > 0)
}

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
    })
}

function sendAddresses(emails: string[]): { Email: string }[] {
  return emails.map((email) => ({ Email: email.trim() }))
}

/**
 * Maps the validated form to the Send API contract. Empty optional fields are
 * omitted, and `Date`, `Headers` and `Attachments` are never part of S8a.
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

  return request
}
