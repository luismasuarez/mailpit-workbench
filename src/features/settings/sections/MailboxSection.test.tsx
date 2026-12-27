import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PREFS_STORAGE_KEY } from '@/lib/prefs'
import { createTestWrapper } from '@/test/render'
import { MailboxSection } from './MailboxSection'

class FakeNotification {
  static permission: NotificationPermission = 'default'
  static requestPermission = vi.fn(async () => {
    FakeNotification.permission = 'granted'
    return 'granted' as NotificationPermission
  })

  constructor() {}
}

function storedPreferences() {
  return JSON.parse(window.localStorage.getItem(PREFS_STORAGE_KEY) ?? '{}')
}

beforeEach(() => {
  FakeNotification.permission = 'default'
  FakeNotification.requestPermission = vi.fn(async () => {
    FakeNotification.permission = 'granted'
    return 'granted' as NotificationPermission
  })
  vi.stubGlobal('Notification', FakeNotification)
  vi.stubGlobal('isSecureContext', true)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('MailboxSection notifications', () => {
  it('requests permission and enables notifications from the settings control', async () => {
    render(<MailboxSection />, {
      wrapper: createTestWrapper({ preferences: { browserNotifications: false } }),
    })

    fireEvent.click(screen.getByRole('button', { name: 'Activar notificaciones' }))

    await waitFor(() => expect(storedPreferences().browserNotifications).toBe(true))
    expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1)
    const toggle = screen.getByRole('switch', { name: 'Notificaciones del navegador' })
    expect(toggle).toBeChecked()

    fireEvent.click(toggle)
    await waitFor(() => expect(storedPreferences().browserNotifications).toBe(false))
    expect(toggle).not.toBeChecked()
  })

  it('explains when notifications are blocked by the browser', () => {
    FakeNotification.permission = 'denied'
    render(<MailboxSection />, {
      wrapper: createTestWrapper({ preferences: { browserNotifications: false } }),
    })

    expect(
      screen.getByText(
        'Las notificaciones están bloqueadas para este sitio. Permítelas en los ajustes del navegador y recarga.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Activar notificaciones' })).not.toBeInTheDocument()
  })
})
