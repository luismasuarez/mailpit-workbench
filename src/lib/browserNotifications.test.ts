import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTranslator } from '@/lib/i18n/translate'
import { makeSummary } from '@/test/fixtures'
import {
  notificationPermissionState,
  requestNotificationPermission,
  showMailNotification,
} from './browserNotifications'

class FakeNotification {
  static permission: NotificationPermission = 'default'
  static requestPermission = vi.fn<() => Promise<NotificationPermission>>()
  static instances: FakeNotification[] = []

  onclick: (() => void) | null = null
  closed = false
  readonly title: string
  readonly options: NotificationOptions

  constructor(title: string, options: NotificationOptions = {}) {
    this.title = title
    this.options = options
    FakeNotification.instances.push(this)
  }

  close() {
    this.closed = true
  }
}

function installNotification(permission: NotificationPermission = 'granted') {
  FakeNotification.permission = permission
  FakeNotification.instances = []
  FakeNotification.requestPermission.mockReset()
  vi.stubGlobal('Notification', FakeNotification)
  vi.stubGlobal('isSecureContext', true)
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('browserNotifications', () => {
  it('reports unsupported, insecure and browser permission states', () => {
    vi.stubGlobal('Notification', undefined)
    expect(notificationPermissionState()).toBe('unsupported')

    installNotification('granted')
    vi.stubGlobal('isSecureContext', false)
    expect(notificationPermissionState()).toBe('insecure')

    vi.stubGlobal('isSecureContext', true)
    expect(notificationPermissionState()).toBe('granted')
  })

  it('requests permission through the Notification API', async () => {
    installNotification('default')
    FakeNotification.requestPermission.mockResolvedValue('granted')

    FakeNotification.requestPermission.mockResolvedValueOnce('granted')
    await expect(requestNotificationPermission()).resolves.toBe('granted')
    expect(FakeNotification.requestPermission).toHaveBeenCalledTimes(1)

    FakeNotification.permission = 'denied'
    FakeNotification.requestPermission.mockResolvedValueOnce('denied')
    await expect(requestNotificationPermission()).resolves.toBe('denied')
  })

  it('shows a localized notification and opens its message on click', () => {
    installNotification('granted')
    const focus = vi.spyOn(window, 'focus').mockImplementation(() => {})
    const onOpen = vi.fn()
    const t = createTranslator('es')

    const notification = showMailNotification(
      makeSummary({
        ID: 'msg-42',
        From: { Name: 'Remitente', Address: 'sender@example.test' },
        Subject: 'Asunto de prueba',
      }),
      { t, onOpen },
    )

    expect(notification).toBeInstanceOf(FakeNotification)
    const fake = FakeNotification.instances[0]
    expect(fake.title).toBe('Nuevo correo de sender@example.test')
    expect(fake.options).toMatchObject({
      body: 'Asunto de prueba',
      icon: '/notification.png?v=4',
      tag: 'mailpit-msg-42',
    })

    fake.onclick?.()
    expect(onOpen).toHaveBeenCalledWith('msg-42')
    expect(focus).toHaveBeenCalled()
    expect(fake.closed).toBe(true)
  })

  it('does not create notifications without granted permission', () => {
    installNotification('default')
    const t = createTranslator('es')

    expect(
      showMailNotification(makeSummary(), { t, onOpen: vi.fn() }),
    ).toBeNull()
    expect(FakeNotification.instances).toHaveLength(0)
  })
})
