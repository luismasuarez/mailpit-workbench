import { describe, expect, it } from 'vitest'
import { createTranslator } from '@/lib/i18n/translate'
import { describeMailpitError } from './errors'
import { MailpitError } from './http'

describe('describeMailpitError', () => {
  it('explains a pruned or deleted message for a message 404', () => {
    const error = new MailpitError(404, 'message not found')

    expect(describeMailpitError(error, 'message')).toBe(
      'El mensaje ya no existe. Puede haber sido eliminado o podado.',
    )
  })

  it('uses the generic 404 copy outside a message context', () => {
    const error = new MailpitError(404, 'message not found')

    expect(describeMailpitError(error)).toBe(
      'El mensaje ya no está disponible; actualiza la bandeja.',
    )
    expect(describeMailpitError(error, 'release')).toBe(
      'El mensaje ya no está disponible; actualiza la bandeja.',
    )
  })

  it('explains payload limits for 413', () => {
    expect(describeMailpitError(new MailpitError(413, 'too large'))).toBe(
      'El mensaje supera el tamaño máximo de Mailpit.',
    )
  })

  it('explains saturation for 503', () => {
    expect(describeMailpitError(new MailpitError(503, 'busy'))).toBe(
      'Mailpit está ocupado. Reintenta en unos segundos.',
    )
  })

  it('returns the server message for other HTTP errors', () => {
    expect(describeMailpitError(new MailpitError(400, 'invalid format'))).toBe(
      'invalid format',
    )
  })

  it('explains a network failure without hardcoding the Mailpit URL', () => {
    expect(describeMailpitError(new TypeError('Failed to fetch'))).toBe(
      'No se pudo conectar con Mailpit. Comprueba que esté en marcha.',
    )
  })

  it('translates known errors when a translator is provided', () => {
    const t = createTranslator('en')

    expect(describeMailpitError(new MailpitError(404, 'gone'), 'message', t)).toBe(
      'The message no longer exists. It may have been deleted or pruned.',
    )
    expect(describeMailpitError(new MailpitError(404, 'gone'), 'release', t)).toBe(
      'The message is no longer available; refresh the inbox.',
    )
    expect(describeMailpitError(new MailpitError(413, 'too large'), undefined, t)).toBe(
      "The message exceeds Mailpit's maximum size.",
    )
    expect(describeMailpitError(new MailpitError(503, 'busy'), undefined, t)).toBe(
      'Mailpit is busy. Try again in a few seconds.',
    )
    expect(describeMailpitError(new MailpitError(400, ''), undefined, t)).toBe(
      'Mailpit returned an error.',
    )
    expect(describeMailpitError(new TypeError('Failed to fetch'), undefined, t)).toBe(
      'Could not connect to Mailpit. Check that it is running.',
    )
  })

  it('keeps the server message even when a translator is provided', () => {
    const t = createTranslator('en')

    expect(describeMailpitError(new MailpitError(400, 'invalid format'), undefined, t)).toBe(
      'invalid format',
    )
  })
})
