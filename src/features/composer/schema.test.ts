import { describe, expect, it } from 'vitest'
import { createTranslator } from '@/lib/i18n/translate'
import { MAX_MESSAGE_TAGS } from '@/lib/tags'
import {
  buildSendRequest,
  createEmptyMessageForm,
  createMessageSchema,
  duplicateHeaderMessage,
  HEADER_KEY_INVALID,
  HEADER_VALUE_REQUIRED,
  CONTENT_ID_REQUIRED,
  restrictedHeaderMessage,
  type ComposerAttachment,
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

const tEn = createTranslator('en')

function parseEn(values: MessageFormValues) {
  return createMessageSchema(projectTags, tEn).safeParse(values)
}

function attachment(
  overrides: Partial<ComposerAttachment> = {},
): ComposerAttachment {
  return {
    id: 'attachment-1',
    name: 'nota.txt',
    contentType: 'text/plain',
    size: 4,
    content: 'data:text/plain;base64,aG9sYQ==',
    inline: false,
    contentId: 'nota',
    ...overrides,
  }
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

describe('custom headers', () => {
  it('accepts valid rows and includes them in the payload', () => {
    const values = validValues({
      headers: [
        { key: 'X-Env', value: 'smoke' },
        { key: 'X-Trace', value: 'abc-123' },
      ],
    })

    expect(parse(values).success).toBe(true)
    expect(buildSendRequest(values).Headers).toEqual({
      'X-Env': 'smoke',
      'X-Trace': 'abc-123',
    })
  })

  it('rejects keys outside printable ASCII or containing a colon', () => {
    for (const key of ['X Env', 'X:Env', 'X-Énv']) {
      const result = parse(validValues({ headers: [{ key, value: 'v' }] }))

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              path: ['headers', 0, 'key'],
              message: HEADER_KEY_INVALID,
            }),
          ]),
        )
      }
    }
  })

  it('rejects a header row with an empty value', () => {
    const result = parse(
      validValues({ headers: [{ key: 'X-Env', value: '   ' }] }),
    )

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['headers', 0, 'value'],
            message: HEADER_VALUE_REQUIRED,
          }),
        ]),
      )
    }
  })

  it('rejects duplicate keys case-insensitively', () => {
    const result = parse(
      validValues({
        headers: [
          { key: 'X-Env', value: 'smoke' },
          { key: 'x-env', value: 'other' },
        ],
      }),
    )

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['headers', 1, 'key'],
            message: duplicateHeaderMessage('x-env'),
          }),
        ]),
      )
    }
  })

  it.each([
    'To',
    'from',
    'Cc',
    'Bcc',
    'Reply-To',
    'Date',
    'dAtE',
    'Subject',
    'Content-Type',
    'Mime-Version',
    'X-Tags',
    'x-tags',
  ])('rejects the restricted header %s', (key) => {
    const result = parse(
      validValues({ headers: [{ key, value: 'anything' }] }),
    )

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['headers', 0, 'key'],
            message: restrictedHeaderMessage(key),
          }),
        ]),
      )
    }
  })

  it('ignores fully blank rows and never sends them', () => {
    const values = validValues({
      headers: [
        { key: '', value: '' },
        { key: 'X-Env', value: 'smoke' },
      ],
    })

    expect(parse(values).success).toBe(true)
    expect(buildSendRequest(values).Headers).toEqual({ 'X-Env': 'smoke' })
  })

  it('omits empty, duplicate and restricted rows from the payload defensively', () => {
    const payload = buildSendRequest(
      validValues({
        headers: [
          { key: 'X-Env', value: 'smoke' },
          { key: 'x-env', value: 'again' },
          { key: 'Date', value: '2026-12-11' },
          { key: 'X-Tags', value: 'tag' },
          { key: 'X-Empty', value: '   ' },
        ],
      }),
    )

    expect(payload.Headers).toEqual({ 'X-Env': 'smoke' })
    expect(payload).not.toHaveProperty('Date')
  })
})

describe('attachments', () => {
  it('maps Filename, ContentType and Content without ContentID by default', () => {
    const payload = buildSendRequest(
      validValues({ attachments: [attachment()] }),
    )

    expect(payload.Attachments).toEqual([
      {
        Filename: 'nota.txt',
        ContentType: 'text/plain',
        Content: 'data:text/plain;base64,aG9sYQ==',
      },
    ])
    expect(payload.Attachments?.[0]).not.toHaveProperty('ContentID')
  })

  it('includes ContentID for an inline image', () => {
    const payload = buildSendRequest(
      validValues({
        attachments: [
          attachment({
            name: 'logo.png',
            contentType: 'image/png',
            content: 'data:image/png;base64,iVBORw0KGgo=',
            inline: true,
            contentId: 'logo-cid',
          }),
        ],
      }),
    )

    expect(payload.Attachments).toEqual([
      {
        Filename: 'logo.png',
        ContentType: 'image/png',
        ContentID: 'logo-cid',
        Content: 'data:image/png;base64,iVBORw0KGgo=',
      },
    ])
  })

  it('requires a ContentID when an image is inline', () => {
    const result = parse(
      validValues({
        attachments: [
          attachment({
            name: 'logo.png',
            contentType: 'image/png',
            inline: true,
            contentId: '   ',
          }),
        ],
      }),
    )

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['attachments', 0, 'contentId'],
            message: CONTENT_ID_REQUIRED,
          }),
        ]),
      )
    }
  })

  it('accepts an inline image with a ContentID', () => {
    expect(
      parse(
        validValues({
          attachments: [
            attachment({
              name: 'logo.png',
              contentType: 'image/png',
              inline: true,
              contentId: 'logo',
            }),
          ],
        }),
      ).success,
    ).toBe(true)
  })

  it('never sends ContentID for a non-image, even if inline is set', () => {
    const payload = buildSendRequest(
      validValues({
        attachments: [attachment({ inline: true, contentId: 'nota-cid' })],
      }),
    )

    expect(payload.Attachments?.[0]).not.toHaveProperty('ContentID')
  })

  it('omits Attachments when there are no files', () => {
    expect(buildSendRequest(validValues())).not.toHaveProperty('Attachments')
  })
})

describe('createMessageSchema (en)', () => {
  it('translates the email errors', () => {
    for (const [from, message] of [
      ['', 'Enter an email.'],
      ['not-an-email', 'Enter a valid email.'],
    ] as const) {
      const result = parseEn(validValues({ from }))

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ path: ['from'], message }),
          ]),
        )
      }
    }
  })

  it('translates the recipient and content errors', () => {
    const result = parseEn(validValues({ to: [], cc: [], bcc: [], text: '  ', html: '' }))

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['to'],
            message: 'Add at least one recipient.',
          }),
          expect.objectContaining({
            path: ['text'],
            message: 'Write the message text or HTML.',
          }),
        ]),
      )
    }
  })

  it('translates the tag limit and project errors', () => {
    const tags = Array.from({ length: MAX_MESSAGE_TAGS }, (_, index) => `tag-${index}`)
    const result = parseEn(
      validValues({ project: 'wb.project.desconocido', tags }),
    )

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['project'],
            message: 'Select an existing project.',
          }),
          expect.objectContaining({
            path: ['tags'],
            message: `Maximum ${MAX_MESSAGE_TAGS} tags per message.`,
          }),
        ]),
      )
    }
  })

  it('translates the project-tag field error', () => {
    const result = parseEn(validValues({ tags: ['wb.project.beta'] }))

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['tags'],
            message:
              'Project tags (wb.project.*) are chosen in the Project field.',
          }),
        ]),
      )
    }
  })

  it('translates restricted and duplicate header errors', () => {
    const result = parseEn(
      validValues({
        headers: [
          { key: 'To', value: 'other@test.local' },
          { key: 'X-Env', value: 'smoke' },
          { key: 'x-env', value: 'other' },
          { key: 'DaTe', value: '2026-12-11' },
        ],
      }),
    )

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['headers', 0, 'key'],
            message:
              '“To” is edited in Recipients; Mailpit does not allow overriding it.',
          }),
          expect.objectContaining({
            path: ['headers', 2, 'key'],
            message: 'The header “x-env” is duplicated.',
          }),
          expect.objectContaining({
            path: ['headers', 3, 'key'],
            message:
              'Mailpit sets “Date” when creating the message; it cannot be defined.',
          }),
        ]),
      )
    }
  })

  it('translates the ContentID error', () => {
    const result = parseEn(
      validValues({
        attachments: [
          attachment({
            name: 'logo.png',
            contentType: 'image/png',
            inline: true,
            contentId: '   ',
          }),
        ],
      }),
    )

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: ['attachments', 0, 'contentId'],
            message: 'Enter a ContentID for the inline attachment.',
          }),
        ]),
      )
    }
  })
})
