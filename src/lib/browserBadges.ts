export const APP_TITLE = 'Mailpit Workbench'
export const FAVICON_BASE_HREF = '/favicon.svg?v=2'

const BADGE_BACKGROUND = '#dc2626'
const BADGE_FOREGROUND = '#ffffff'

interface NavigatorWithBadge {
  setAppBadge?: (contents?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

/** Returns the document title with the unread count as its leading badge. */
export function titleForUnread(unread: number): string {
  const count = Math.max(0, Math.floor(unread))
  return count > 0 ? `(${count}) ${APP_TITLE}` : APP_TITLE
}

/** Keeps the favicon badge legible for large unread counts. */
export function badgeCountLabel(unread: number): string {
  const count = Math.max(0, Math.floor(unread))
  if (count > 999) return `${Math.floor(count / 1000)}k`
  return String(count)
}

export function syncAppBadge(unread: number): void {
  if (typeof navigator === 'undefined') return

  const badgeNavigator = navigator as unknown as NavigatorWithBadge
  const count = Math.max(0, Math.floor(unread))
  try {
    if (count > 0) {
      if (typeof badgeNavigator.setAppBadge === 'function') {
        void badgeNavigator.setAppBadge(count).catch(() => {})
      }
      return
    }

    if (typeof badgeNavigator.clearAppBadge === 'function') {
      void badgeNavigator.clearAppBadge().catch(() => {})
    } else if (typeof badgeNavigator.setAppBadge === 'function') {
      void badgeNavigator.setAppBadge(0).catch(() => {})
    }
  } catch {
    // Badging is a progressive enhancement; unsupported or denied calls are safe to ignore.
  }
}

export interface FaviconBadgeCanvas {
  clearRect(x: number, y: number, width: number, height: number): void
  drawImage(
    image: CanvasImageSource,
    dx: number,
    dy: number,
    dwidth: number,
    dheight: number,
  ): void
  measureText(text: string): TextMetrics
  fillText(text: string, x: number, y: number): void
  beginPath(): void
  roundRect?(x: number, y: number, width: number, height: number, radii?: number | DOMPointInit | (number | DOMPointInit)[]): void
  fillRect(x: number, y: number, width: number, height: number): void
  fill(): void
  fillStyle: string | CanvasGradient | CanvasPattern
  font: string
  textAlign: CanvasTextAlign
  textBaseline: CanvasTextBaseline
}

/** Paints the static favicon plus a bottom-right unread counter onto a 64px canvas. */
export function paintFaviconBadge(
  ctx: FaviconBadgeCanvas,
  icon: CanvasImageSource | null,
  unread: number,
  size = 64,
): void {
  ctx.clearRect(0, 0, size, size)
  if (icon) ctx.drawImage(icon, 0, 0, size, size)

  const label = badgeCountLabel(unread)
  const fontSize = label.length > 3 ? 24 : label.length > 2 ? 28 : 36
  const paddingX = 5
  const paddingY = 3

  ctx.font = `700 ${fontSize}px Arial, sans-serif`
  ctx.textAlign = 'right'
  ctx.textBaseline = 'top'
  const textWidth = ctx.measureText(label).width ?? fontSize * label.length * 0.6
  const width = Math.ceil(textWidth) + paddingX * 2
  const height = fontSize + paddingY * 2
  const x = size - width - 1
  const y = size - height - 1

  ctx.fillStyle = BADGE_BACKGROUND
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath()
    ctx.roundRect(x, y, width, height, 8)
    ctx.fill()
  } else {
    ctx.fillRect(x, y, width, height)
  }

  ctx.fillStyle = BADGE_FOREGROUND
  ctx.fillText(label, size - paddingX - 1, y + paddingY)
}
