import { useCallback, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MailpitMessageSummary } from '@/api/types'
import { useI18n } from '@/app/i18n-context'
import { usePreferences } from '@/app/preferences-context'
import { showMailNotification } from '@/lib/browserNotifications'

const THROTTLE_MS = 2000

/**
 * Bridges realtime `new` events to one throttled desktop notification. The
 * local preference is checked at event time so toggling it does not reopen the
 * WebSocket subscription.
 */
export function useMailNotifications() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { preferences } = usePreferences()
  const enabledRef = useRef(preferences.browserNotifications)
  const tRef = useRef(t)
  const navigateRef = useRef(navigate)
  const lastShownAt = useRef(0)

  useEffect(() => {
    enabledRef.current = preferences.browserNotifications
  }, [preferences.browserNotifications])

  useEffect(() => {
    tRef.current = t
  }, [t])

  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  return useCallback((message: MailpitMessageSummary) => {
    if (!enabledRef.current) return

    const now = Date.now()
    if (now - lastShownAt.current < THROTTLE_MS) return

    const notification = showMailNotification(message, {
      t: tRef.current,
      onOpen: (id) => {
        navigateRef.current({ pathname: '/', search: `?id=${encodeURIComponent(id)}` })
      },
    })
    if (notification) lastShownAt.current = now
  }, [])
}
