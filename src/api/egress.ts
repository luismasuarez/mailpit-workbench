import { jsonBody, request, requestVoid } from './http'
import type { MailpitSendRequest, MailpitSendResponse } from './types'

export interface SendMessageResult {
  ID: string
}

/** Creates a fixture directly in Mailpit; it never goes through SMTP or chaos. */
export async function sendMessage(
  message: MailpitSendRequest,
  signal?: AbortSignal,
): Promise<SendMessageResult> {
  const response = await request<MailpitSendResponse>('/api/v1/send', {
    method: 'POST',
    ...jsonBody(message),
    ...(signal ? { signal } : {}),
  })

  return { ID: response.ID ?? '' }
}

/**
 * Relays a stored message through Mailpit's configured SMTP server. Mailpit
 * returns plain text `ok`; the maximum verifiable state is "accepted", never
 * "delivered". The operation is not idempotent and must not be retried
 * automatically.
 */
export async function releaseMessage(
  id: string,
  to: string[],
  signal?: AbortSignal,
): Promise<void> {
  await requestVoid(`/api/v1/message/${encodeURIComponent(id)}/release`, {
    method: 'POST',
    ...jsonBody({ To: to }),
    ...(signal ? { signal } : {}),
  })
}
