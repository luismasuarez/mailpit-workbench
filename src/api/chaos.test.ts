import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, makeChaos } from '@/test/fixtures'
import { getChaos, setChaos } from './chaos'
import { MailpitError } from './http'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getChaos', () => {
  it('gets /api/v1/chaos and normalizes all three triggers', async () => {
    const payload = makeChaos({
      Sender: { ErrorCode: 550, Probability: 25 },
      Recipient: { ErrorCode: 451, Probability: 0 },
      Authentication: { ErrorCode: 535, Probability: 100 },
    })
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(payload))
    vi.stubGlobal('fetch', fetchMock)

    await expect(getChaos()).resolves.toEqual(payload)

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/chaos', undefined)
  })

  it('fills omitted triggers with Mailpit defaults', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ Sender: { ErrorCode: 500, Probability: 10 } }),
      ),
    )

    await expect(getChaos()).resolves.toEqual({
      Sender: { ErrorCode: 500, Probability: 10 },
      Recipient: { ErrorCode: 451, Probability: 0 },
      Authentication: { ErrorCode: 535, Probability: 0 },
    })
  })

  it('passes an AbortSignal when provided', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(makeChaos()))
    vi.stubGlobal('fetch', fetchMock)
    const controller = new AbortController()

    await getChaos(controller.signal)

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/chaos', {
      signal: controller.signal,
    })
  })

  it('throws MailpitError when chaos is not enabled', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('Chaos is not enabled', {
          status: 400,
          statusText: 'Bad Request',
        }),
      ),
    )

    const error = await getChaos().catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(MailpitError)
    expect((error as MailpitError).status).toBe(400)
    expect((error as MailpitError).message).toBe('Chaos is not enabled')
  })
})

describe('setChaos', () => {
  it('puts all three triggers to /api/v1/chaos and returns the updated config', async () => {
    const triggers = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
      Recipient: { ErrorCode: 451, Probability: 25 },
      Authentication: { ErrorCode: 535, Probability: 0 },
    })
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(triggers))
    vi.stubGlobal('fetch', fetchMock)

    await expect(setChaos(triggers)).resolves.toEqual(triggers)

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/chaos', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(triggers),
    })
  })

  it('throws MailpitError with the server text when chaos is disabled', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('Chaos is not enabled', {
          status: 400,
          statusText: 'Bad Request',
        }),
      ),
    )

    const error = await setChaos(makeChaos()).catch(
      (reason: unknown) => reason,
    )

    expect(error).toBeInstanceOf(MailpitError)
    expect((error as MailpitError).status).toBe(400)
    expect((error as MailpitError).message).toBe('Chaos is not enabled')
  })
})
