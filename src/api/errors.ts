import { MailpitError } from './http'

export type MailpitErrorContext = 'message' | 'release'

/**
 * Maps Mailpit/network failures to UI copy. The context only changes the 404
 * wording: a missing message is a pruned/message-level situation, while other
 * 404s mean the resource is no longer available.
 */
export function describeMailpitError(
  error: unknown,
  context?: MailpitErrorContext,
): string {
  if (error instanceof MailpitError) {
    switch (error.status) {
      case 404:
        return context === 'message'
          ? 'El mensaje ya no existe. Puede haber sido eliminado o podado.'
          : 'El mensaje ya no está disponible; actualiza la bandeja.'
      case 413:
        return 'El mensaje supera el tamaño máximo de Mailpit.'
      case 503:
        return 'Mailpit está ocupado. Reintenta en unos segundos.'
      default:
        return error.message.trim() || 'Mailpit devolvió un error.'
    }
  }

  return 'No se pudo conectar con Mailpit. Comprueba que esté en marcha.'
}
