import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keys } from '@/api/keys'
import type { MailpitInfo } from '@/api/types'
import type { MailpitEventHandlers } from '@/lib/mailpitEvents'
import { headersFixture, makeDetail, makeInfo, makeList, makeSummary } from '@/test/fixtures'
import { createTestQueryClient } from '@/test/render'
import { useRealtime } from './realtime'

vi.mock('@/lib/mailpitEvents', () => ({
  subscribeMailpitEvents: vi.fn(),
}))

import { subscribeMailpitEvents } from '@/lib/mailpitEvents'

const subscribeMock = vi.mocked(subscribeMailpitEvents)
let handlers: MailpitEventHandlers | undefined

beforeEach(() => {
  vi.useFakeTimers()
  subscribeMock.mockImplementation((next) => {
    handlers = next
    return () => {}
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  handlers = undefined
})

describe('useRealtime', () => {
  it('patches info from stats and invalidates message lists after new events', () => {
    const queryClient = createTestQueryClient({ gcTime: Infinity })
    const scope = { tag: null, q: '', timeZone: 'UTC' }
    queryClient.setQueryData(keys.info, makeInfo())
    queryClient.setQueryData(keys.messages(scope), makeList())

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useRealtime(), { wrapper })

    act(() => {
      handlers?.onOpen?.()
    })
    expect(result.current.live).toBe(true)

    act(() => {
      handlers?.onEvent?.({
        Type: 'stats',
        Data: { Total: 9, Unread: 3, Version: 'v1.34.2' },
      })
    })
    expect(queryClient.getQueryData<MailpitInfo>(keys.info)).toMatchObject({
      Messages: 9,
      Unread: 3,
      Version: 'v1.34.2',
    })

    act(() => {
      handlers?.onEvent?.({ Type: 'new', Data: makeSummary() })
    })
    expect(queryClient.getQueryData<MailpitInfo>(keys.info)).toMatchObject({
      Messages: 10,
      Unread: 4,
    })
    act(() => {
      vi.advanceTimersByTime(400)
    })

    expect(queryClient.getQueryState(keys.messages(scope))?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(keys.info)?.isInvalidated).toBe(true)
  })

  it('forwards new messages to the notification callback', () => {
    const queryClient = createTestQueryClient({ gcTime: Infinity })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const onNewMessage = vi.fn()
    renderHook(() => useRealtime({ onNewMessage }), { wrapper })
    const summary = makeSummary({ ID: 'msg-new' })

    act(() => {
      handlers?.onEvent?.({ Type: 'new', Data: summary })
    })
    expect(onNewMessage).toHaveBeenCalledWith(summary)

    act(() => {
      handlers?.onEvent?.({ Type: 'stats', Data: { Total: 1, Unread: 1, Version: 'v1.35.1' } })
    })
    expect(onNewMessage).toHaveBeenCalledTimes(1)
  })

  it('invalidates the affected detail on update and delete events', () => {
    const queryClient = createTestQueryClient({ gcTime: Infinity })
    queryClient.setQueryData(keys.message('msg-1'), {
      message: makeDetail({ ID: 'msg-1' }),
      headers: headersFixture,
    })
    queryClient.setQueryData(keys.message('msg-2'), {
      message: makeDetail({ ID: 'msg-2' }),
      headers: headersFixture,
    })

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    renderHook(() => useRealtime(), { wrapper })

    act(() => {
      handlers?.onEvent?.({ Type: 'update', Data: { ID: 'msg-1' } })
    })
    expect(queryClient.getQueryState(keys.message('msg-1'))?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(keys.message('msg-2'))?.isInvalidated).toBe(false)

    act(() => {
      handlers?.onEvent?.({ Type: 'delete', Data: { ID: 'msg-2' } })
    })
    expect(queryClient.getQueryState(keys.message('msg-2'))?.isInvalidated).toBe(true)
  })

  it('invalidates every detail on truncate', () => {
    const queryClient = createTestQueryClient({ gcTime: Infinity })
    queryClient.setQueryData(keys.message('msg-1'), {
      message: makeDetail({ ID: 'msg-1' }),
      headers: headersFixture,
    })
    queryClient.setQueryData(keys.message('msg-2'), {
      message: makeDetail({ ID: 'msg-2' }),
      headers: headersFixture,
    })

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    renderHook(() => useRealtime(), { wrapper })

    act(() => {
      handlers?.onEvent?.({ Type: 'truncate', Data: null })
    })

    expect(queryClient.getQueryState(keys.message('msg-1'))?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(keys.message('msg-2'))?.isInvalidated).toBe(true)
  })

  it('invalidates everything when the socket reconnects', () => {
    const queryClient = createTestQueryClient({ gcTime: Infinity })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    renderHook(() => useRealtime(), { wrapper })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    act(() => {
      handlers?.onOpen?.()
    })
    expect(invalidateSpy).not.toHaveBeenCalled()

    act(() => {
      handlers?.onClose?.()
    })
    act(() => {
      handlers?.onOpen?.()
    })

    expect(invalidateSpy).toHaveBeenCalled()
  })

  it('falls back to polling only while the socket is closed', () => {
    const queryClient = createTestQueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useRealtime(), { wrapper })

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    act(() => {
      vi.advanceTimersByTime(15_000)
    })
    expect(invalidateSpy).toHaveBeenCalled()

    act(() => {
      handlers?.onOpen?.()
    })
    invalidateSpy.mockClear()
    act(() => {
      vi.advanceTimersByTime(15_000)
    })
    expect(invalidateSpy).not.toHaveBeenCalled()
    expect(result.current.live).toBe(true)
  })
})
