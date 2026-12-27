import { useEffect, useRef } from 'react'
import {
  FAVICON_BASE_HREF,
  paintFaviconBadge,
  syncAppBadge,
  titleForUnread,
} from '@/lib/browserBadges'

const FAVICON_SIZE = 64

/**
 * Mirrors Mailpit's unread count into the browser tab title, the favicon badge
 * and the optional installed-app badge. All three are progressive enhancements.
 */
export function useUnreadBadge(unread: number): void {
  const linkRef = useRef<HTMLLinkElement | null>(null)
  const originalHrefRef = useRef<string | null>(null)

  useEffect(() => {
    document.title = titleForUnread(unread)
  }, [unread])

  useEffect(() => {
    syncAppBadge(unread)
  }, [unread])

  useEffect(() => {
    if (!linkRef.current) {
      const link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
      if (!link) return
      linkRef.current = link
      originalHrefRef.current = link.getAttribute('href') || FAVICON_BASE_HREF
    }

    const link = linkRef.current
    const originalHref = originalHrefRef.current
    if (!link || !originalHref) return

    if (unread <= 0) {
      link.setAttribute('href', originalHref)
      return
    }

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
        link.setAttribute('href', originalHref)
      }
    }
    image.onerror = () => {
      if (!cancelled) link.setAttribute('href', originalHref)
    }
    image.src = originalHref

    return () => {
      cancelled = true
    }
  }, [unread])
}
