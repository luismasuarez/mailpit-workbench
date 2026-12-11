import { describe, expect, it } from 'vitest'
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
})
