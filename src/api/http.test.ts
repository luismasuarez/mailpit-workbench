import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTranslator } from '@/lib/i18n/translate'
import { describeMailpitError } from './errors'
import { jsonBody, MailpitError, request, requestText, requestVoid } from './http'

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

  it('keeps the message empty when the body and status text are empty', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 500, statusText: '' })),
    )

    const error = await request('/api/v1/messages').catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(MailpitError)
    expect((error as MailpitError).status).toBe(500)
    expect((error as MailpitError).message).toBe('')
    expect(
      describeMailpitError(error, undefined, createTranslator('en')),
    ).toBe('Mailpit returned an error.')
  })

  it('serializes JSON bodies with the content-type header', () => {
    expect(jsonBody({ IDs: ['abc'], Read: true })).toEqual({
      headers: { 'content-type': 'application/json' },
      body: '{"IDs":["abc"],"Read":true}',
    })
  })
})

describe('requestText', () => {
  it('returns the response body as text on success', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('From: from@test.local\nSubject: Hola\n', { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(requestText('/api/v1/message/msg-1/raw')).resolves.toBe(
      'From: from@test.local\nSubject: Hola\n',
    )
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/message/msg-1/raw', undefined)
  })

  it('throws MailpitError with the trimmed body on an HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('  no encontrado  ', { status: 404, statusText: 'Not Found' }),
      ),
    )

    const error = await requestText('/api/v1/message/missing/raw').catch(
      (reason: unknown) => reason,
    )

    expect(error).toBeInstanceOf(MailpitError)
    expect((error as MailpitError).status).toBe(404)
    expect((error as MailpitError).message).toBe('no encontrado')
  })

  it('propagates network errors from fetch without wrapping them', async () => {
    const networkError = new TypeError('Failed to fetch')
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(networkError))

    await expect(requestText('/api/v1/message/msg-1/raw')).rejects.toBe(networkError)
  })
})
