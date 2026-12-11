import { QueryClient } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MailpitError } from '@/api/http'
import { keys } from '@/api/keys'
import { jsonResponse, makeChaos } from '@/test/fixtures'
import { createTestQueryClient, createTestWrapper } from '@/test/render'
import { useChaos, useSetChaos } from './queries'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useChaos', () => {
  it('does not request /chaos when disabled', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useChaos({ enabled: false }), {
      wrapper: createTestWrapper(),
    })

    await waitFor(() => expect(result.current.fetchStatus).toBe('idle'))
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('loads the chaos configuration when enabled', async () => {
    const chaos = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
    })
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(chaos))
    vi.stubGlobal('fetch', fetchMock)

    const { result } = renderHook(() => useChaos({ enabled: true }), {
      wrapper: createTestWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual(chaos)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/chaos',
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    )
  })
})

describe('useSetChaos', () => {
  it('updates the chaos cache and invalidates chaos and info', async () => {
    const updated = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
    })
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(updated))
    vi.stubGlobal('fetch', fetchMock)
    const queryClient = createTestQueryClient()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useSetChaos(), {
      wrapper: createTestWrapper({ queryClient }),
    })

    await result.current.mutateAsync(updated)

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/chaos', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(updated),
    })
    expect(queryClient.getQueryData(keys.chaos)).toEqual(updated)
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: keys.chaos })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: keys.info })
  })

  it('does not retry automatically after a failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response('busy', { status: 503 }))
    vi.stubGlobal('fetch', fetchMock)
    const queryClient = new QueryClient({
      defaultOptions: {
        // A hostile default proves the hook pins retry to 0.
        mutations: { retry: 3, retryDelay: 0 },
      },
    })

    const { result } = renderHook(() => useSetChaos(), {
      wrapper: createTestWrapper({ queryClient }),
    })

    await expect(result.current.mutateAsync(makeChaos())).rejects.toBeInstanceOf(
      MailpitError,
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
