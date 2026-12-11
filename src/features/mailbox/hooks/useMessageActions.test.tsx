import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { keys } from '@/api/keys'
import type { MailpitListResponse } from '@/api/types'
import { makeList, makeSummary } from '@/test/fixtures'
import { createTestQueryClient } from '@/test/render'
import { useMessageActions } from './useMessageActions'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useMessageActions', () => {
  it('marks a message read optimistically and rolls back when the mutation fails', async () => {
    let rejectRequest: (reason?: unknown) => void = () => {}
    const pendingRequest = new Promise<Response>((_resolve, reject) => {
      rejectRequest = reject
    })

    vi.stubGlobal('fetch', vi.fn(() => pendingRequest))

    const queryClient = createTestQueryClient({ gcTime: Infinity })
    const scope = { tag: null, q: '' }
    const listKey = keys.messages(scope)
    queryClient.setQueryData(
      listKey,
      makeList({ messages: [makeSummary({ ID: 'msg-1', Read: false })] }),
    )

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useMessageActions(), { wrapper })

    act(() => {
      result.current.markRead({ id: 'msg-1', read: true })
    })

    await waitFor(() => {
      const data = queryClient.getQueryData<MailpitListResponse>(listKey)
      expect(data?.messages[0].Read).toBe(true)
    })

    act(() => {
      rejectRequest(new Error('No se pudo marcar como leído.'))
    })

    await waitFor(() => {
      const data = queryClient.getQueryData<MailpitListResponse>(listKey)
      expect(data?.messages[0].Read).toBe(false)
    })
  })
})
