import { render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import { createTestWrapper } from '@/test/render'
import { headersFixture, jsonResponse, makeDetail, makeInfo, makeList, makeSummary } from '@/test/fixtures'
import { useMailbox } from './useMailbox'
import { useMessageDetail } from './useMessageDetail'

afterEach(() => {
  vi.unstubAllGlobals()
})

function installFetchMock(handler: (url: string) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => handler(String(input)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('useMailbox', () => {
  it('loads the mailbox with one messages request and one info request', async () => {
    const fetchMock = installFetchMock((url) => {
      if (url.includes('/api/v1/info')) return jsonResponse(makeInfo())
      if (url.includes('/api/v1/messages')) return jsonResponse(makeList())
      return jsonResponse({}, 404)
    })

    const { result } = renderHook(() => useMailbox(), {
      wrapper: createTestWrapper({ route: '/' }),
    })

    await waitFor(() => expect(result.current.messages).toHaveLength(1))

    const urls = fetchMock.mock.calls.map(([input]) => String(input))
    expect(urls.filter((url) => url.includes('/api/v1/messages'))).toHaveLength(1)
    expect(urls.filter((url) => url.includes('/api/v1/info'))).toHaveLength(1)
    expect(urls.some((url) => url.includes('/api/v1/search'))).toBe(false)
  })

  it('uses the search endpoint with the tag scope and the preferred timezone', async () => {
    const fetchMock = installFetchMock((url) => {
      if (url.includes('/api/v1/info')) {
        return jsonResponse(makeInfo({ Tags: { 'wb.project.alfa': 1 } }))
      }
      if (url.includes('/api/v1/search')) {
        return jsonResponse(makeList({ messages: [makeSummary({ Tags: ['wb.project.alfa'] })] }))
      }
      return jsonResponse(makeList())
    })

    const { result } = renderHook(() => useMailbox(), {
      wrapper: createTestWrapper({
        route: '/?tag=wb.project.alfa',
        preferences: { timeZone: 'Europe/Madrid' },
      }),
    })

    await waitFor(() => expect(result.current.messages).toHaveLength(1))

    const searchUrl = fetchMock.mock.calls
      .map(([input]) => new URL(String(input), 'http://localhost'))
      .find((url) => url.pathname === '/api/v1/search')

    expect(searchUrl?.searchParams.get('query')).toBe('tag:wb.project.alfa')
    expect(searchUrl?.searchParams.get('tz')).toBe('Europe/Madrid')
  })

  it('opens the detail selected by ?id on a cold load', async () => {
    const fetchMock = installFetchMock((url) => {
      if (url.includes('/api/v1/info')) return jsonResponse(makeInfo())
      if (url.includes('/api/v1/messages')) return jsonResponse(makeList())
      if (url.includes('/api/v1/message/msg-1/headers')) return jsonResponse(headersFixture)
      if (url.includes('/api/v1/message/msg-1')) return jsonResponse(makeDetail())
      return jsonResponse({}, 404)
    })

    const { result } = renderHook(
      () => {
        const mailbox = useMailbox()
        const detail = useMessageDetail(mailbox.selectedId)
        return { mailbox, detail }
      },
      { wrapper: createTestWrapper({ route: '/?id=msg-1' }) },
    )

    await waitFor(() => expect(result.current.mailbox.selectedId).toBe('msg-1'))
    await waitFor(() => expect(result.current.detail.data?.message.ID).toBe('msg-1'))

    const urls = fetchMock.mock.calls.map(([input]) => String(input))
    expect(urls.some((url) => url.includes('/api/v1/message/msg-1'))).toBe(true)
    expect(urls.some((url) => url.includes('/api/v1/message/msg-1/headers'))).toBe(true)
  })

  it('clamps an out-of-range page back into the loaded window', async () => {
    installFetchMock((url) => {
      if (url.includes('/api/v1/info')) return jsonResponse(makeInfo({ Messages: 2 }))
      if (url.includes('/api/v1/messages')) {
        return jsonResponse(
          makeList({
            total: 2,
            messages: [
              makeSummary({ ID: 'msg-1' }),
              makeSummary({ ID: 'msg-2', Subject: 'Segundo' }),
            ],
          }),
        )
      }
      return jsonResponse({}, 404)
    })

    function MailboxHarness() {
      const mailbox = useMailbox()
      const location = useLocation()
      return (
        <div>
          <span data-testid="location">{location.search}</span>
          <span data-testid="count">{mailbox.messages.length}</span>
        </div>
      )
    }

    render(<MailboxHarness />, {
      wrapper: createTestWrapper({ route: '/?page=5' }),
    })

    await waitFor(() => expect(screen.getByTestId('count').textContent).toBe('2'))
    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe(''))
  })
})
