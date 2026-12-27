import type { MailpitMessageSummary } from '@/api/types'
import type { Translate } from '@/lib/i18n/translate'

export type NotificationState =
  | NotificationPermission
  | 'unsupported'
  | 'insecure'

export const NOTIFICATION_ICON = '/notification.png?v=3'

/** Feature-detects the Notification API and its secure-context requirement. */
export function notificationPermissionState(): NotificationState {
  if (typeof window === 'undefined') return 'unsupported'
  if (typeof window.Notification === 'undefined') return 'unsupported'
  if (window.isSecureContext === false) return 'insecure'
  return window.Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationState> {
  const current = notificationPermissionState()
  if (current === 'unsupported' || current === 'insecure') return current

  try {
    return await window.Notification.requestPermission()
  } catch {
    return notificationPermissionState()
  }
}

export interface MailNotificationOptions {
  t: Translate
  onOpen: (messageId: string) => void
}

function senderLabel(message: MailpitMessageSummary, t: Translate): string {
  const from = message.From
  return from?.Address?.trim() || from?.Name?.trim() || t('notification.unknownSender')
}

/**
 * Shows one browser notification for a newly arrived message. The caller owns
 * permission, preference and throttling. Returns null when notifications are
 * unavailable or not granted.
 */
export function showMailNotification(
  message: MailpitMessageSummary,
  { t, onOpen }: MailNotificationOptions,
): Notification | null {
  if (notificationPermissionState() !== 'granted') return null

  const sender = senderLabel(message, t)
  const subject = message.Subject?.trim() || t('mailbox.row.noSubject')

  try {
    const notification = new window.Notification(
      t('notification.newMailTitle', { sender }),
      {
        body: subject.slice(0, 160),
        icon: NOTIFICATION_ICON,
        tag: `mailpit-${message.ID}`,
      },
    )

    notification.onclick = () => {
      window.focus()
      onOpen(message.ID)
      notification.close()
    }

    return notification
  } catch {
    return null
  }
}
