import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { keys } from '@/api/keys'
import type { MailpitListResponse } from '@/api/types'
import { makeList, makeSummary } from '@/test/fixtures'
import { createTestQueryClient, createTestWrapper } from '@/test/render'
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
    const scope = { tag: null, q: '', timeZone: 'UTC' }
    const listKey = keys.messages(scope)
    queryClient.setQueryData(
      listKey,
      makeList({ messages: [makeSummary({ ID: 'msg-1', Read: false })] }),
    )

    const wrapper = createTestWrapper({
      queryClient,
      preferences: { timeZone: 'UTC' },
    })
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

  it('passes the preferred timezone to search-based mutations', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), init })
        return new Response('', { status: 200 })
      }),
    )

    const queryClient = createTestQueryClient()
    const wrapper = createTestWrapper({
      queryClient,
      preferences: { timeZone: 'Europe/Madrid' },
    })
    const { result } = renderHook(() => useMessageActions(), { wrapper })

    await act(async () => {
      await result.current.deleteMessagesBySearch('tag:wb.project.alfa')
    })
    await act(async () => {
      await result.current.markAllRead({
        read: true,
        search: 'tag:wb.project.alfa',
      })
    })

    const deleteCall = calls.find((call) => call.init?.method === 'DELETE')
    const markCall = calls.find((call) => call.init?.method === 'PUT')
    expect(deleteCall).toBeDefined()
    expect(markCall).toBeDefined()

    const deleteUrl = new URL(deleteCall!.url, 'http://localhost')
    expect(deleteUrl.pathname).toBe('/api/v1/search')
    expect(deleteUrl.searchParams.get('query')).toBe('tag:wb.project.alfa')
    expect(deleteUrl.searchParams.get('tz')).toBe('Europe/Madrid')

    const markUrl = new URL(markCall!.url, 'http://localhost')
    expect(markUrl.pathname).toBe('/api/v1/messages')
    expect(markUrl.searchParams.get('tz')).toBe('Europe/Madrid')
    expect(JSON.parse(String(markCall!.init?.body))).toEqual({
      Read: true,
      Search: 'tag:wb.project.alfa',
    })
  })
})
