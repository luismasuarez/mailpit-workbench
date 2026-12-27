import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  APP_TITLE,
  badgeCountLabel,
  paintFaviconBadge,
  syncAppBadge,
  titleForUnread,
  type FaviconBadgeCanvas,
} from './browserBadges'

function mockCanvas(): FaviconBadgeCanvas {
  return {
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 10 }) as TextMetrics),
    fillText: vi.fn(),
    beginPath: vi.fn(),
    roundRect: vi.fn(),
    fillRect: vi.fn(),
    fill: vi.fn(),
    fillStyle: '',
    font: '',
    textAlign: 'start',
    textBaseline: 'alphabetic',
  }
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'setAppBadge')
  Reflect.deleteProperty(navigator, 'clearAppBadge')
  vi.restoreAllMocks()
})

describe('browserBadges', () => {
  it('formats the document title with the unread count', () => {
    expect(titleForUnread(0)).toBe(APP_TITLE)
    expect(titleForUnread(-2)).toBe(APP_TITLE)
    expect(titleForUnread(3)).toBe(`(3) ${APP_TITLE}`)
  })

  it('labels the favicon counter and abbreviates large counts', () => {
    expect(badgeCountLabel(0)).toBe('0')
    expect(badgeCountLabel(12)).toBe('12')
    expect(badgeCountLabel(999)).toBe('999')
    expect(badgeCountLabel(1200)).toBe('1k')
  })

  it('paints the icon and a rounded badge counter', () => {
    const ctx = mockCanvas()
    const icon = {} as CanvasImageSource

    paintFaviconBadge(ctx, icon, 7)

    expect(ctx.drawImage).toHaveBeenCalledWith(icon, 0, 0, 64, 64)
    expect(ctx.fillText).toHaveBeenCalledWith('7', expect.any(Number), expect.any(Number))
    expect(ctx.roundRect).toHaveBeenCalled()
    expect(ctx.fill).toHaveBeenCalled()
  })

  it('falls back to a rectangular badge when roundRect is unavailable', () => {
    const ctx = mockCanvas()
    ctx.roundRect = undefined

    paintFaviconBadge(ctx, null, 1000)

    expect(ctx.drawImage).not.toHaveBeenCalled()
    expect(ctx.fillRect).toHaveBeenCalled()
    expect(ctx.fillText).toHaveBeenCalledWith('1k', expect.any(Number), expect.any(Number))
  })

  it('syncs the app badge when supported and clears it at zero', () => {
    const setAppBadge = vi.fn().mockResolvedValue(undefined)
    const clearAppBadge = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'setAppBadge', {
      configurable: true,
      value: setAppBadge,
    })
    Object.defineProperty(navigator, 'clearAppBadge', {
      configurable: true,
      value: clearAppBadge,
    })

    syncAppBadge(4)
    expect(setAppBadge).toHaveBeenCalledWith(4)

    syncAppBadge(0)
    expect(clearAppBadge).toHaveBeenCalledTimes(1)
  })

  it('does not throw when the badge API is absent', () => {
    expect(() => syncAppBadge(2)).not.toThrow()
  })
})
