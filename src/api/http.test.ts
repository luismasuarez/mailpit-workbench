import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonBody, MailpitError, request, requestVoid } from './http'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('request', () => {
  it('returns the parsed JSON body on success', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ messages_count: 2 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(request<{ messages_count: number }>('/api/v1/messages')).resolves.toEqual({
      messages_count: 2,
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/messages', undefined)
  })

  it('throws MailpitError with the trimmed response text on an HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('El mensaje ya no existe.\n', {
          status: 404,
          statusText: 'Not Found',
        }),
      ),
    )

    const error = await request('/api/v1/message/missing').catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(MailpitError)
    expect((error as MailpitError).status).toBe(404)
    expect((error as MailpitError).message).toBe('El mensaje ya no existe.')
  })

  it('falls back to the status text when the error body is empty', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('', { status: 503, statusText: 'Service Unavailable' }),
      ),
    )

    const error = await requestVoid('/api/v1/messages').catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(MailpitError)
    expect((error as MailpitError).status).toBe(503)
    expect((error as MailpitError).message).toBe('Service Unavailable')
  })

  it('propagates network errors from fetch without wrapping them', async () => {
    const networkError = new TypeError('Failed to fetch')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(networkError))

    await expect(request('/api/v1/messages')).rejects.toBe(networkError)
  })

  it('serializes JSON bodies with the content-type header', () => {
    expect(jsonBody({ IDs: ['abc'], Read: true })).toEqual({
      headers: { 'content-type': 'application/json' },
      body: '{"IDs":["abc"],"Read":true}',
    })
  })
})
