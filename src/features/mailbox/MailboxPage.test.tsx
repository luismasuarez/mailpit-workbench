import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, makeInfo, makeList, makeWebUi } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { MailboxPage } from './MailboxPage'

vi.mock('@/features/composer/CreateMessageSheet', () => ({
  CreateMessageSheet: ({
    open,
    defaultProjectTag,
  }: {
    open: boolean
    defaultProjectTag?: string | null
  }) =>
    open ? (
      <div data-testid="composer-open" data-project={defaultProjectTag ?? ''} />
    ) : null,
}))

const originalInnerWidth = window.innerWidth

function installFetchMock(tags: Record<string, number> = {}) {
  const messages = makeList({
    messages: [],
    total: 0,
    messages_count: 0,
    messages_unread: 0,
  })
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes('/api/v1/info')) return jsonResponse(makeInfo({ Tags: tags }))
    if (url.includes('/api/v1/webui')) return jsonResponse(makeWebUi())
    if (url.includes('/api/v1/messages')) return jsonResponse(messages)
    return jsonResponse({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  // The mobile branch renders the same header without ResizablePanelGroup.
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: 800,
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: originalInnerWidth,
  })
})

describe('MailboxPage composer entry points', () => {
  it.each([
    ['⌘N', { metaKey: true }],
    ['Ctrl+N', { ctrlKey: true }],
  ])('opens the composer with %s', (_label, modifier) => {
    installFetchMock()
    render(<MailboxPage />, { wrapper: createTestWrapper() })

    expect(screen.queryByTestId('composer-open')).toBeNull()

    fireEvent.keyDown(window, { key: 'n', ...modifier })

    expect(screen.getByTestId('composer-open')).toBeInTheDocument()
  })

  it('opens the composer from the primary header button', () => {
    installFetchMock()
    render(<MailboxPage />, { wrapper: createTestWrapper() })

    fireEvent.click(screen.getByRole('button', { name: 'Crear mensaje' }))

    expect(screen.getByTestId('composer-open')).toBeInTheDocument()
  })

  it('passes the active project tag to the composer', () => {
    installFetchMock({ 'wb.project.alfa': 2 })
    render(<MailboxPage />, {
      wrapper: createTestWrapper({ route: '/?tag=wb.project.alfa' }),
    })

    fireEvent.keyDown(window, { key: 'n', metaKey: true })

    expect(screen.getByTestId('composer-open')).toHaveAttribute(
      'data-project',
      'wb.project.alfa',
    )
  })
})
