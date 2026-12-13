import type { MessageKey, Translate } from '@/lib/i18n/translate'
import { MailpitError } from './http'

export type MailpitErrorContext = 'message' | 'release'

interface ErrorCopy {
  messageGone: string
  messageUnavailable: string
  tooLarge: string
  busy: string
  serverError: string
  network: string
}

const SPANISH_COPY: ErrorCopy = {
  messageGone: 'El mensaje ya no existe. Puede haber sido eliminado o podado.',
  messageUnavailable: 'El mensaje ya no está disponible; actualiza la bandeja.',
  tooLarge: 'El mensaje supera el tamaño máximo de Mailpit.',
  busy: 'Mailpit está ocupado. Reintenta en unos segundos.',
  serverError: 'Mailpit devolvió un error.',
  network: 'No se pudo conectar con Mailpit. Comprueba que esté en marcha.',
}

const ERROR_KEYS: Record<keyof ErrorCopy, MessageKey> = {
  messageGone: 'errors.mailpit.messageGone',
  messageUnavailable: 'errors.mailpit.messageUnavailable',
  tooLarge: 'errors.mailpit.tooLarge',
  busy: 'errors.mailpit.busy',
  serverError: 'errors.mailpit.serverError',
  network: 'errors.mailpit.network',
}

function errorCopy(t?: Translate): ErrorCopy {
  if (!t) return SPANISH_COPY
  return {
    messageGone: t(ERROR_KEYS.messageGone),
    messageUnavailable: t(ERROR_KEYS.messageUnavailable),
    tooLarge: t(ERROR_KEYS.tooLarge),
    busy: t(ERROR_KEYS.busy),
    serverError: t(ERROR_KEYS.serverError),
    network: t(ERROR_KEYS.network),
  }
}

/**
 * Maps Mailpit/network failures to UI copy. The context only changes the 404
 * wording: a missing message is a pruned/message-level situation, while other
 * 404s mean the resource is no longer available. Passing `t` translates the
 * known cases; without it the Spanish fallback is kept for the rest of the app.
 */
export function describeMailpitError(
  error: unknown,
  context?: MailpitErrorContext,
  t?: Translate,
): string {
  const copy = errorCopy(t)

  if (error instanceof MailpitError) {
    switch (error.status) {
      case 404:
        return context === 'message' ? copy.messageGone : copy.messageUnavailable
      case 413:
        return copy.tooLarge
      case 503:
        return copy.busy
      default:
        return error.message.trim() || copy.serverError
    }
  }

  return copy.network
}
