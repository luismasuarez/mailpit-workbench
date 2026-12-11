import { describe, expect, it } from 'vitest'
import {
  buildSendRequest,
  createEmptyMessageForm,
  createMessageSchema,
  MAX_MESSAGE_TAGS,
  type MessageFormValues,
} from './schema'

const projectTags = ['wb.project.alfa', 'wb.project.beta']

function validValues(overrides: Partial<MessageFormValues> = {}): MessageFormValues {
  return {
    ...createEmptyMessageForm('wb.project.alfa'),
    from: 'from@test.local',
    to: ['to@test.local'],
    subject: 'Fixture',
    text: 'Hola',
    ...overrides,
  }
}

function parse(values: MessageFormValues) {
  return createMessageSchema(projectTags).safeParse(values)
}

describe('createMessageSchema', () => {
  it('accepts a valid form', () => {
    expect(parse(validValues()).success).toBe(true)
  })

  it('rejects an invalid From email', () => {
    const result = parse(validValues({ from: 'not-an-email' }))

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues.some((issue) => issue.path[0] === 'from')).toBe(
        true,
      )
    }
  })

  it('requires at least one recipient among To, Cc and Bcc', () => {
    const result = parse(validValues({ to: [], cc: [], bcc: [] }))

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['to'],
            message: 'Añade al menos un destinatario.',
          }),
        ]),
      )
    }
  })

  it('requires Text or HTML content', () => {
    const result = parse(validValues({ text: '   ', html: '' }))

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['text'],
            message: 'Escribe el texto o el HTML del mensaje.',
          }),
        ]),
      )
    }
  })

  it('rejects a hand-written wb.project.* tag in the free tags field', () => {
    const result = parse(validValues({ tags: ['wb.project.beta'] }))

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['tags'],
            message: expect.stringContaining('wb.project.*'),
          }),
        ]),
      )
    }
  })

  it('rejects more than 100 tags including the project', () => {
    const tags = Array.from({ length: MAX_MESSAGE_TAGS }, (_, index) => `tag-${index}`)
    const result = parse(validValues({ project: 'wb.project.alfa', tags }))

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['tags'],
            message: `Máximo ${MAX_MESSAGE_TAGS} tags por mensaje.`,
          }),
        ]),
      )
    }
  })

  it('accepts exactly 100 tags including the project', () => {
    const tags = Array.from(
      { length: MAX_MESSAGE_TAGS - 1 },
      (_, index) => `tag-${index}`,
    )

    expect(parse(validValues({ project: 'wb.project.alfa', tags })).success).toBe(
      true,
    )
  })

  it('rejects a project that is not an existing wb.project.* tag', () => {
    const result = parse(validValues({ project: 'wb.project.desconocido' }))

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: ['project'] }),
        ]),
      )
    }
  })
})

describe('buildSendRequest', () => {
  it('maps addresses, content, project and tags without empty fields', () => {
    const payload = buildSendRequest(
      validValues({
        cc: ['cc@test.local'],
        bcc: ['bcc@test.local'],
        replyTo: ['reply@test.local'],
        html: '<p>Hola</p>',
        tags: ['bug', 'checkout'],
      }),
    )

    expect(payload).toEqual({
      From: { Email: 'from@test.local' },
      To: [{ Email: 'to@test.local' }],
      Cc: [{ Email: 'cc@test.local' }],
      Bcc: ['bcc@test.local'],
      ReplyTo: [{ Email: 'reply@test.local' }],
      Subject: 'Fixture',
      Text: 'Hola',
      HTML: '<p>Hola</p>',
      Tags: ['wb.project.alfa', 'bug', 'checkout'],
    })
    expect(payload).not.toHaveProperty('Date')
    expect(payload).not.toHaveProperty('Headers')
    expect(payload).not.toHaveProperty('Attachments')
  })

  it('omits Subject, Text, HTML and Tags when empty', () => {
    const payload = buildSendRequest(
      validValues({
        project: '',
        tags: [],
        subject: '   ',
        text: '   ',
        html: '<p>Hola</p>',
      }),
    )

    expect(payload).toEqual({
      From: { Email: 'from@test.local' },
      To: [{ Email: 'to@test.local' }],
      HTML: '<p>Hola</p>',
    })
  })
})
