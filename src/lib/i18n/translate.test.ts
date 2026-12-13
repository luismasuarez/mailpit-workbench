import { describe, expect, it } from 'vitest'
import type { MessageKey } from './messages/en'
import {
  createPluralizer,
  createTranslator,
  interpolate,
  translateKey,
} from './translate'

describe('translate', () => {
  it('returns the expected text for English and Spanish', () => {
    expect(createTranslator('en')('shell.sidebar.all')).toBe('All')
    expect(createTranslator('es')('shell.sidebar.all')).toBe('Todos')
    expect(createTranslator('en')('settings.title')).toBe('Settings')
    expect(createTranslator('es')('settings.title')).toBe('Ajustes')
  })

  it('interpolates named parameters', () => {
    const en = createTranslator('en')
    const es = createTranslator('es')

    expect(
      en('shell.sidebar.smtpTitle', { address: '127.0.0.1:1025' }),
    ).toBe('Sends test emails to 127.0.0.1:1025')
    expect(
      es('settings.meta', { version: '1.34.1', connection: 'Conectado' }),
    ).toBe('Mailpit 1.34.1 · Conectado')
  })

  it('keeps a missing placeholder visible', () => {
    expect(interpolate('Hello {name}', {})).toBe('Hello {name}')
    expect(interpolate('Hello {name}', { other: 'x' })).toBe('Hello {name}')
    expect(interpolate('Hello {name}', { name: 'Ada' })).toBe('Hello Ada')
  })

  it('falls back to English and then to the key', () => {
    expect(translateKey('shell.sidebar.all', {})).toBe('All')
    expect(
      translateKey('shell.sidebar.all', { 'shell.sidebar.all': 'Todos' }),
    ).toBe('Todos')
    expect(translateKey('missing.key' as MessageKey, {})).toBe('missing.key')
  })
})

describe('createPluralizer', () => {
  it('selects one and other in English', () => {
    const plural = createPluralizer('en', createTranslator('en'))

    expect(plural('mailbox.messages', 0)).toBe('0 messages')
    expect(plural('mailbox.messages', 1)).toBe('1 message')
    expect(plural('mailbox.messages', 2)).toBe('2 messages')
    expect(plural('mailbox.attachments', 1)).toBe('1 attachment')
    expect(plural('mailbox.attachments', 3)).toBe('3 attachments')
    expect(plural('message.inlineImages', 2)).toBe('2 inline images')
    expect(plural('message.release.validRecipients', 1)).toBe(
      '1 valid recipient.',
    )
    expect(plural('checks.html.computed', 1)).toBe('Calculated with 1 result.')
    expect(plural('checks.html.computed', 3)).toBe('Calculated with 3 results.')
    expect(plural('checks.html.tests', 10)).toBe('10 tests')
    expect(plural('checks.html.nodes', 1)).toBe('1 node')
    expect(plural('checks.links.count', 1)).toBe('1 link')
    expect(plural('checks.links.count', 4)).toBe('4 links')
    expect(plural('checks.links.errors', 2)).toBe('2 errors')
    expect(plural('tags.count', 1)).toBe('1 tag')
    expect(plural('tags.count', 3)).toBe('3 tags')
    expect(plural('tags.messages', 1)).toBe('1 message')
    expect(plural('tags.messages', 4)).toBe('4 messages')
  })

  it('selects one and other in Spanish', () => {
    const plural = createPluralizer('es', createTranslator('es'))

    expect(plural('mailbox.messages', 0)).toBe('0 mensajes')
    expect(plural('mailbox.messages', 1)).toBe('1 mensaje')
    expect(plural('mailbox.messages', 2)).toBe('2 mensajes')
    expect(plural('mailbox.unread', 1)).toBe('1 sin leer')
    expect(plural('mailbox.deleted', 2)).toBe('2 mensajes eliminados.')
    expect(plural('message.inlineImages', 2)).toBe('2 imágenes inline')
    expect(plural('message.release.validRecipients', 1)).toBe(
      '1 destinatario válido.',
    )
    expect(plural('checks.html.computed', 1)).toBe('Calculado con 1 resultado.')
    expect(plural('checks.html.computed', 3)).toBe(
      'Calculado con 3 resultados.',
    )
    expect(plural('checks.html.tests', 10)).toBe('10 tests')
    expect(plural('checks.html.nodes', 1)).toBe('1 nodo')
    expect(plural('checks.links.count', 2)).toBe('2 enlaces')
    expect(plural('checks.links.errors', 1)).toBe('1 error')
    expect(plural('checks.links.errors', 3)).toBe('3 errores')
    expect(plural('tags.count', 2)).toBe('2 tags')
    expect(plural('tags.messages', 1)).toBe('1 mensaje')
    expect(plural('tags.messages', 3)).toBe('3 mensajes')
  })
})
