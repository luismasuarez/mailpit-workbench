import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse } from '@/test/fixtures'
import type { MailpitSendRequest } from './types'
import { sendMessage } from './egress'
import { MailpitError } from './http'

afterEach(() => {
  vi.unstubAllGlobals()
})

const request: MailpitSendRequest = {
  From: { Email: 'from@test.local' },
  To: [{ Email: 'to@test.local' }],
  Subject: 'Fixture',
  Text: 'Hola',
  Tags: ['wb.project.alfa'],
}

describe('sendMessage', () => {
  it('posts the payload to /api/v1/send and normalizes the response ID', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ID: 'msg-42' }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(sendMessage(request)).resolves.toEqual({ ID: 'msg-42' })

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(request),
    })
  })

  it('normalizes a missing ID to an empty string', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({})))

    await expect(sendMessage(request)).resolves.toEqual({ ID: '' })
  })

  it('passes an AbortSignal when provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ID: 'msg-1' }))
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()

    await sendMessage(request, controller.signal)

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/send',
      expect.objectContaining({ signal: controller.signal }),
    )
  })

  it('throws MailpitError with the HTTP status on failure', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('payload too large', {
          status: 413,
          statusText: 'Request Entity Too Large',
        }),
      ),
    )

    const error = await sendMessage(request).catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(MailpitError)
    expect((error as MailpitError).status).toBe(413)
    expect((error as MailpitError).message).toBe('payload too large')
  })
})
