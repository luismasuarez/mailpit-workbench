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
  const blobUrlRef = useRef<string | null>(null)

  useEffect(() => {
    document.title = titleForUnread(unread)
  }, [unread])

  useEffect(() => {
    syncAppBadge(unread)
  }, [unread])

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    if (!linkRef.current) linkRef.current = faviconLink()
    const link = linkRef.current
    if (!link) return

    const clearBlobUrl = () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current)
        blobUrlRef.current = null
      }
    }

    // Always redraw from the pristine app icon. Reading link.href here would
    // compound badges on remounts or fast client-side transitions.
    const restoreBaseIcon = () => {
      clearBlobUrl()
      link.setAttribute('href', FAVICON_BASE_HREF)
      link.setAttribute('type', 'image/svg+xml')
      link.setAttribute('sizes', 'any')
    }
    restoreBaseIcon()
    if (unread <= 0) return

    let cancelled = false
    const applyPngIcon = (url: string, revokable: boolean) => {
      const previous = blobUrlRef.current
      link.setAttribute('href', url)
      link.setAttribute('type', 'image/png')
      link.setAttribute('sizes', '64x64')
      blobUrlRef.current = revokable ? url : null
      if (previous && previous !== url) URL.revokeObjectURL(previous)
    }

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

        // Blob URLs work in Brave, which rejects data: favicons. Keep
        // toDataURL as a fallback for older engines without canvas.toBlob.
        if (
          typeof canvas.toBlob === 'function' &&
          typeof URL.createObjectURL === 'function'
        ) {
          canvas.toBlob((blob) => {
            if (cancelled) return
            if (!blob) {
              restoreBaseIcon()
              return
            }
            applyPngIcon(URL.createObjectURL(blob), true)
          }, 'image/png')
        } else {
          applyPngIcon(canvas.toDataURL('image/png'), false)
        }
      } catch {
        restoreBaseIcon()
      }
    }
    image.onerror = () => {
      if (!cancelled) restoreBaseIcon()
    }
    image.src = FAVICON_BASE_HREF

    return () => {
      cancelled = true
    }
  }, [unread])
}
