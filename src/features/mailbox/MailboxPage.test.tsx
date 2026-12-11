import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  headersFixture,
  jsonResponse,
  makeDetail,
  makeInfo,
  makeList,
  makeSummary,
  makeWebUi,
} from '@/test/fixtures'
import type { MailpitMessageSummary } from '@/api/types'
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

function installFetchMock(
  tags: Record<string, number> = {},
  options: { messages?: MailpitMessageSummary[]; relay?: boolean } = {},
) {
  const messages = makeList({
    messages: options.messages ?? [],
    total: options.messages?.length ?? 0,
    messages_count: options.messages?.length ?? 0,
    messages_unread: 0,
  })
  const relay = options.relay === true
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes('/api/v1/info')) return jsonResponse(makeInfo({ Tags: tags }))
    if (url.includes('/api/v1/webui')) {
      return jsonResponse(
        makeWebUi({
          MessageRelay: {
            ...makeWebUi().MessageRelay,
            Enabled: relay,
            SMTPServer: relay ? 'smtp.test.local:25' : '',
            ReturnPath: relay ? 'bounce@test.local' : '',
          },
        }),
      )
    }
    if (url.includes('/api/v1/messages')) return jsonResponse(messages)
    if (url.includes('/api/v1/message/msg-1/headers')) {
      return jsonResponse(headersFixture)
    }
    if (url.includes('/api/v1/message/msg-1')) return jsonResponse(makeDetail())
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
  ])('opens the composer with %s', async (_label, modifier) => {
    installFetchMock()
    render(<MailboxPage />, { wrapper: createTestWrapper() })

    expect(screen.queryByTestId('composer-open')).toBeNull()

    fireEvent.keyDown(window, { key: 'n', ...modifier })

    expect(await screen.findByTestId('composer-open')).toBeInTheDocument()
  })

  it('opens the composer from the primary header button', async () => {
    installFetchMock()
    render(<MailboxPage />, { wrapper: createTestWrapper() })

    fireEvent.click(screen.getByRole('button', { name: 'Crear mensaje' }))

    expect(await screen.findByTestId('composer-open')).toBeInTheDocument()
  })

  it('passes the active project tag to the composer', async () => {
    installFetchMock({ 'wb.project.alfa': 2 })
    render(<MailboxPage />, {
      wrapper: createTestWrapper({ route: '/?tag=wb.project.alfa' }),
    })

    fireEvent.keyDown(window, { key: 'n', metaKey: true })

    expect(await screen.findByTestId('composer-open')).toHaveAttribute(
      'data-project',
      'wb.project.alfa',
    )
  })
})

describe('MailboxPage release dialog', () => {
  it('opens the release dialog for the selected message', async () => {
    installFetchMock({}, { messages: [makeSummary()], relay: true })
    render(<MailboxPage />, {
      wrapper: createTestWrapper({ route: '/?id=msg-1' }),
    })

    expect(
      await screen.findByRole('heading', { name: 'Mensaje de prueba' }),
    ).toBeInTheDocument()

    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Más acciones del mensaje' }),
      { button: 0, ctrlKey: false, pointerType: 'mouse' },
    )
    const item = await screen.findByRole('menuitem', {
      name: 'Reenviar a SMTP…',
    })
    expect(item).not.toHaveAttribute('aria-disabled')

    fireEvent.click(item)

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Reenviar a SMTP real')
    expect(screen.getByText('smtp.test.local:25')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: 'Cancelar' }),
    )

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })
})
