import { useEffect, useRef } from 'react'
import {
  FAVICON_BASE_HREF,
  paintFaviconBadge,
  syncAppBadge,
  titleForUnread,
} from '@/lib/browserBadges'

const FAVICON_SIZE = 64

function faviconLink(): HTMLLinkElement | null {
  return (
    document.querySelector<HTMLLinkElement>('#app-favicon') ??
    document.querySelector<HTMLLinkElement>('link[rel~="icon"][type="image/svg+xml"]') ??
    document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
  )
}

/**
 * Mirrors Mailpit's unread count into the browser tab title, the favicon badge
 * and the optional installed-app badge. All three are progressive enhancements.
 */
export function useUnreadBadge(unread: number): void {
  const linkRef = useRef<HTMLLinkElement | null>(null)

  useEffect(() => {
    document.title = titleForUnread(unread)
  }, [unread])

  useEffect(() => {
    syncAppBadge(unread)
  }, [unread])

  useEffect(() => {
    if (!linkRef.current) linkRef.current = faviconLink()
    const link = linkRef.current
    if (!link) return

    // Always redraw from the pristine app icon. Reading link.href here would
    // compound badges on remounts or fast client-side transitions.
    link.setAttribute('href', FAVICON_BASE_HREF)
    if (unread <= 0) return

    let cancelled = false
    const image = new Image()
    image.onload = () => {
      if (cancelled) return
      try {
        const canvas = document.createElement('canvas')
        canvas.width = FAVICON_SIZE
        canvas.height = FAVICON_SIZE
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        paintFaviconBadge(ctx, image, unread, FAVICON_SIZE)
        link.setAttribute('href', canvas.toDataURL('image/png'))
      } catch {
        link.setAttribute('href', FAVICON_BASE_HREF)
      }
    }
    image.onerror = () => {
      if (!cancelled) link.setAttribute('href', FAVICON_BASE_HREF)
    }
    image.src = FAVICON_BASE_HREF

    return () => {
      cancelled = true
    }
  }, [unread])
}
