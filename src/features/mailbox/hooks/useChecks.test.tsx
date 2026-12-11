import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  jsonResponse,
  makeHtmlCheck,
  makeLinkCheck,
  makeRspamdCheck,
  makeSpamCheck,
} from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { useHtmlCheck } from './useHtmlCheck'
import { useLinkCheck } from './useLinkCheck'
import { useSpamCheck } from './useSpamCheck'

afterEach(() => {
  vi.unstubAllGlobals()
})

function installFetchMock(handler: (url: string) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => handler(String(input)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('useHtmlCheck', () => {
  it('only requests the HTML check when enabled', async () => {
    const fetchMock = installFetchMock(() => jsonResponse(makeHtmlCheck()))

    const { result, rerender } = renderHook(
      ({ enabled }: { enabled: boolean }) => useHtmlCheck('msg-1', enabled),
      {
        wrapper: createTestWrapper(),
        initialProps: { enabled: false },
      },
    )

    expect(fetchMock).not.toHaveBeenCalled()

    rerender({ enabled: true })
    await waitFor(() => expect(result.current.data?.Total.Supported).toBe(50))

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      '/api/v1/message/msg-1/html-check',
    )
  })
})

describe('useLinkCheck', () => {
  it('does not run until enabled and requires a new run when follow changes', async () => {
    const fetchMock = installFetchMock(() => jsonResponse(makeLinkCheck()))

    const { result, rerender } = renderHook(
      ({ follow, enabled }: { follow: boolean; enabled: boolean }) =>
        useLinkCheck('msg-1', follow, enabled),
      {
        wrapper: createTestWrapper(),
        initialProps: { follow: false, enabled: false },
      },
    )

    expect(fetchMock).not.toHaveBeenCalled()

    rerender({ follow: false, enabled: true })
    await waitFor(() => expect(result.current.data?.Links).toHaveLength(4))
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      '/api/v1/message/msg-1/link-check?follow=false',
    )

    rerender({ follow: true, enabled: false })
    expect(fetchMock).toHaveBeenCalledTimes(1)

    rerender({ follow: true, enabled: true })
    await waitFor(() => expect(result.current.data?.Links).toHaveLength(4))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      '/api/v1/message/msg-1/link-check?follow=true',
    )
  })
})

describe('useSpamCheck', () => {
  it('uses the selected service endpoint', async () => {
    const fetchMock = installFetchMock((url) =>
      jsonResponse(url.includes('rspamd') ? makeRspamdCheck() : makeSpamCheck()),
    )

    const { result, rerender } = renderHook(
      ({ kind }: { kind: 'spamassassin' | 'rspamd' }) =>
        useSpamCheck('msg-1', kind, true),
      {
        wrapper: createTestWrapper(),
        initialProps: { kind: 'spamassassin' },
      },
    )

    await waitFor(() => expect(result.current.data?.Score).toBe(7.2))
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      '/api/v1/message/msg-1/sa-check',
    )

    rerender({ kind: 'rspamd' })
    await waitFor(() => expect(result.current.data?.Score).toBe(6.5))
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      '/api/v1/message/msg-1/rspamd-check',
    )
  })
})
