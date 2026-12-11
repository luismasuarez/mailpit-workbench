import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestWrapper } from '@/test/render'
import { useMessageSource, type MessageSourceMode } from './useMessageSource'

afterEach(() => {
  vi.unstubAllGlobals()
})

function installFetchMock(handler: (url: string) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => handler(String(input)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('useMessageSource', () => {
  it('does not request text or raw until that source mode is active', async () => {
    const fetchMock = installFetchMock((url) => {
      if (url.includes('/view/msg-1.txt')) return new Response('texto renderizado')
      if (url.includes('/api/v1/message/msg-1/raw')) return new Response('raw eml')
      if (url.includes('/view/msg-2.txt')) return new Response('texto dos')
      return new Response('not found', { status: 404 })
    })

    const { result, rerender } = renderHook(
      ({ id, mode }: { id: string; mode: MessageSourceMode }) =>
        useMessageSource(id, mode),
      {
        wrapper: createTestWrapper(),
        initialProps: { id: 'msg-1', mode: 'rendered' },
      },
    )

    expect(fetchMock).not.toHaveBeenCalled()

    rerender({ id: 'msg-1', mode: 'html' })
    expect(fetchMock).not.toHaveBeenCalled()

    rerender({ id: 'msg-1', mode: 'text' })
    await waitFor(() => expect(result.current.data).toBe('texto renderizado'))

    expect(
      fetchMock.mock.calls.some(([input]) => String(input) === '/view/msg-1.txt'),
    ).toBe(true)

    rerender({ id: 'msg-1', mode: 'raw' })
    await waitFor(() => expect(result.current.data).toBe('raw eml'))
    expect(
      fetchMock.mock.calls.some(
        ([input]) => String(input) === '/api/v1/message/msg-1/raw',
      ),
    ).toBe(true)

    rerender({ id: 'msg-2', mode: 'text' })
    await waitFor(() => expect(result.current.data).toBe('texto dos'))
    expect(
      fetchMock.mock.calls.some(([input]) => String(input) === '/view/msg-2.txt'),
    ).toBe(true)
  })

  it('surfaces the error and recovers through refetch', async () => {
    let attempts = 0
    const fetchMock = installFetchMock(() => {
      attempts += 1
      if (attempts === 1) {
        return new Response('Mailpit no pudo leer el mensaje', { status: 500 })
      }
      return new Response('texto recuperado')
    })

    const { result } = renderHook(() => useMessageSource('msg-1', 'text'), {
      wrapper: createTestWrapper(),
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    await act(async () => {
      await result.current.refetch()
    })

    await waitFor(() => expect(result.current.data).toBe('texto recuperado'))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
