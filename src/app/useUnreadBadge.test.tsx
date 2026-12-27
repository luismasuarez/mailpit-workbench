import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APP_TITLE, FAVICON_BASE_HREF } from '@/lib/browserBadges'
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

const createObjectURL = vi.fn(() => 'blob:http://localhost/badge')
const revokeObjectURL = vi.fn()

beforeEach(() => {
  vi.stubGlobal('Image', FakeImage)
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: createObjectURL,
  })
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    value: revokeObjectURL,
  })
  const legacy = document.createElement('link')
  legacy.rel = 'icon'
  legacy.setAttribute('href', '/favicon.ico')
  document.head.append(legacy)
  const link = document.createElement('link')
  link.id = 'app-favicon'
  link.rel = 'icon'
  link.type = 'image/svg+xml'
  link.setAttribute('href', FAVICON_BASE_HREF)
  document.head.append(link)
})

afterEach(() => {
  document.head
    .querySelectorAll('link[rel~="icon"]')
    .forEach((node) => node.remove())
  Reflect.deleteProperty(URL, 'createObjectURL')
  Reflect.deleteProperty(URL, 'revokeObjectURL')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  createObjectURL.mockClear()
  revokeObjectURL.mockClear()
})

describe('useUnreadBadge', () => {
  it('updates the title, blob favicon and app badge with the unread count', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      (callback: BlobCallback) => callback(new Blob(['badge'], { type: 'image/png' })),
    )
    const setAppBadge = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'setAppBadge', {
      configurable: true,
      value: setAppBadge,
    })

    const { rerender } = renderHook(
      ({ unread }: { unread: number }) => useUnreadBadge(unread),
      { initialProps: { unread: 3 } },
    )

    expect(document.title).toBe(`(3) ${APP_TITLE}`)
    expect(setAppBadge).toHaveBeenCalledWith(3)
    const icon = document.head.querySelector<HTMLLinkElement>('#app-favicon')
    await waitFor(() =>
      expect(icon?.getAttribute('href')).toBe('blob:http://localhost/badge'),
    )
    expect(icon?.getAttribute('type')).toBe('image/png')
    expect(icon?.getAttribute('sizes')).toBe('64x64')
    expect(context.fillText).toHaveBeenCalledWith(
      '3',
      expect.any(Number),
      expect.any(Number),
    )
    expect(document.head.querySelector<HTMLLinkElement>('link[href="/favicon.ico"]')).not.toBeNull()

    rerender({ unread: 0 })

    expect(document.title).toBe(APP_TITLE)
    expect(icon?.getAttribute('href')).toBe(FAVICON_BASE_HREF)
    expect(icon?.getAttribute('type')).toBe('image/svg+xml')
    expect(icon?.getAttribute('sizes')).toBe('any')
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/badge')
    expect(setAppBadge).toHaveBeenCalledWith(0)
    Reflect.deleteProperty(navigator, 'setAppBadge')
  })
})
