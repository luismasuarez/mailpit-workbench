import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_TITLE } from '@/lib/browserBadges'
import { useUnreadBadge } from './useUnreadBadge'

class FakeImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null

  set src(_value: string) {
    queueMicrotask(() => this.onload?.())
  }
}

const context = {
  clearRect: vi.fn(),
  drawImage: vi.fn(),
  measureText: vi.fn(() => ({ width: 10 }) as TextMetrics),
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

beforeEach(() => {
  vi.stubGlobal('Image', FakeImage)
  const link = document.createElement('link')
  link.rel = 'icon'
  link.setAttribute('href', '/favicon.svg')
  document.head.append(link)
})

afterEach(() => {
  document.head.querySelectorAll('link[rel~="icon"]').forEach((node) => node.remove())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('useUnreadBadge', () => {
  it('updates the title, favicon and app badge with the unread count', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      'data:image/png;base64,badge',
    )
    const setAppBadge = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'setAppBadge', {
      configurable: true,
      value: setAppBadge,
    })

    const { rerender } = renderHook(({ unread }: { unread: number }) => useUnreadBadge(unread), {
      initialProps: { unread: 3 },
    })

    expect(document.title).toBe(`(3) ${APP_TITLE}`)
    expect(setAppBadge).toHaveBeenCalledWith(3)
    const icon = document.head.querySelector<HTMLLinkElement>('link[rel~="icon"]')
    await waitFor(() =>
      expect(icon?.getAttribute('href')).toBe('data:image/png;base64,badge'),
    )
    expect(context.fillText).toHaveBeenCalledWith('3', expect.any(Number), expect.any(Number))

    rerender({ unread: 0 })

    expect(document.title).toBe(APP_TITLE)
    expect(icon?.getAttribute('href')).toBe('/favicon.svg')
    expect(setAppBadge).toHaveBeenCalledWith(0)
    Reflect.deleteProperty(navigator, 'setAppBadge')
  })
})
