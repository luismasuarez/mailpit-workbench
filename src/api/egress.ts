import { jsonBody, request } from './http'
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
