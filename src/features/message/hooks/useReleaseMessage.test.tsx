import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MailpitError } from '@/api/http'
import { useReleaseMessage } from './useReleaseMessage'

const releaseMessage = vi.hoisted(() => vi.fn())

vi.mock('@/api/egress', () => ({ releaseMessage }))

function createClient() {
  return new QueryClient({
    defaultOptions: {
      // A hostile default proves the hook pins retry to 0.
      mutations: { retry: 3, retryDelay: 0 },
    },
  })
}

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
  }
}

afterEach(() => {
  releaseMessage.mockReset()
})

describe('useReleaseMessage', () => {
  it('releases the message and does not invalidate list caches', async () => {
    releaseMessage.mockResolvedValue(undefined)
    const queryClient = createClient()
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const { result } = renderHook(() => useReleaseMessage(), {
      wrapper: createWrapper(queryClient),
    })

    await result.current.mutateAsync({
      id: 'msg-1',
      to: ['uno@test.local', 'dos@test.local'],
    })

    expect(releaseMessage).toHaveBeenCalledWith('msg-1', [
      'uno@test.local',
      'dos@test.local',
    ])
    expect(invalidateSpy).not.toHaveBeenCalled()
  })

  it('does not retry automatically after a failure', async () => {
    releaseMessage.mockRejectedValue(new MailpitError(503, 'busy'))
    const queryClient = createClient()

    const { result } = renderHook(() => useReleaseMessage(), {
      wrapper: createWrapper(queryClient),
    })

    await expect(
      result.current.mutateAsync({ id: 'msg-1', to: ['uno@test.local'] }),
    ).rejects.toBeInstanceOf(MailpitError)

    expect(releaseMessage).toHaveBeenCalledTimes(1)
  })
})
