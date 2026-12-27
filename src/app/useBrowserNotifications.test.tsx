import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeSummary } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { useMailNotifications } from './useBrowserNotifications'

class FakeNotification {
  static permission: NotificationPermission = 'granted'
  static instances: FakeNotification[] = []

  onclick: (() => void) | null = null
  readonly title: string
  readonly options: NotificationOptions

  constructor(title: string, options: NotificationOptions = {}) {
    this.title = title
    this.options = options
    FakeNotification.instances.push(this)
  }

  close() {}
}

beforeEach(() => {
  vi.useFakeTimers()
  FakeNotification.permission = 'granted'
  FakeNotification.instances = []
  vi.stubGlobal('Notification', FakeNotification)
  vi.stubGlobal('isSecureContext', true)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('useMailNotifications', () => {
  it('notifies for new messages only when enabled and throttles bursts', () => {
    const wrapper = createTestWrapper({ preferences: { browserNotifications: true } })
    const { result } = renderHook(() => useMailNotifications(), { wrapper })

    act(() => {
      result.current(makeSummary({ Subject: 'Primero' }))
      result.current(makeSummary({ ID: 'msg-2', Subject: 'Segundo' }))
    })
    expect(FakeNotification.instances).toHaveLength(1)
    expect(FakeNotification.instances[0].options.body).toBe('Primero')

    act(() => {
      vi.advanceTimersByTime(2000)
      result.current(makeSummary({ ID: 'msg-3', Subject: 'Tercero' }))
    })
    expect(FakeNotification.instances).toHaveLength(2)
    expect(FakeNotification.instances[1].options.body).toBe('Tercero')
  })

  it('stays silent when the local preference is disabled', () => {
    const wrapper = createTestWrapper({ preferences: { browserNotifications: false } })
    const { result } = renderHook(() => useMailNotifications(), { wrapper })

    act(() => {
      result.current(makeSummary())
    })
    expect(FakeNotification.instances).toHaveLength(0)
  })
})
