import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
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
  toast.dismiss()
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

describe('MailboxPage English locale', () => {
  it('renders the mailbox chrome in English with pluralized meta', async () => {
    installFetchMock(
      {},
      {
        messages: [
          makeSummary({ Created: '2026-12-10T10:00:00Z' }),
          makeSummary({ ID: 'msg-2', Created: '2026-12-09T10:00:00Z' }),
        ],
      },
    )
    render(<MailboxPage />, { wrapper: createTestWrapper({ locale: 'en' }) })

    expect(
      await screen.findByRole('heading', { name: 'Inbox' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'New message' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Actions' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Refresh inbox' }),
    ).toBeInTheDocument()
    expect(
      screen.getByPlaceholderText('Search in All messages…'),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/2 messages · 0 unread/),
    ).toBeInTheDocument()
  })

  it('uses the singular form for a single message', async () => {
    installFetchMock({}, { messages: [makeSummary()] })
    render(<MailboxPage />, { wrapper: createTestWrapper({ locale: 'en' }) })

    expect(await screen.findByText(/1 message · 0 unread/)).toBeInTheDocument()
  })

  it('renders the empty inbox in English', async () => {
    installFetchMock()
    render(<MailboxPage />, { wrapper: createTestWrapper({ locale: 'en' }) })

    expect(await screen.findByText('Inbox empty')).toBeInTheDocument()
    expect(
      screen.getByText('X-Tags: wb.project.<slug>'),
    ).toBeInTheDocument()
  })

  it('confirms bulk deletion in English with pluralized copy', async () => {
    installFetchMock(
      {},
      {
        messages: [
          makeSummary({ Created: '2026-12-10T10:00:00Z' }),
          makeSummary({ ID: 'msg-2', Created: '2026-12-09T10:00:00Z' }),
        ],
      },
    )
    render(<MailboxPage />, { wrapper: createTestWrapper({ locale: 'en' }) })

    await screen.findByText(/2 messages · 0 unread/)

    fireEvent.pointerDown(screen.getByRole('button', { name: 'Actions' }), {
      button: 0,
      ctrlKey: false,
      pointerType: 'mouse',
    })
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Delete 2 messages' }),
    )

    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Delete 2 messages')
    expect(dialog).toHaveTextContent(
      'These messages will be deleted from Mailpit.',
    )
    expect(dialog).toHaveTextContent('2 messages · 0 unread')
    expect(dialog).toHaveTextContent('Type delete to confirm')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    )
  })
})

describe('MailboxPage read toggle', () => {
  function installReadStateMock(initialRead: boolean) {
    let read = initialRead
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        if (url.includes('/api/v1/info')) return jsonResponse(makeInfo())
        if (url.includes('/api/v1/webui')) return jsonResponse(makeWebUi())
        if (url.includes('/api/v1/messages')) {
          if (init?.method === 'PUT') {
            read = (JSON.parse(String(init.body)) as { Read: boolean }).Read
            return new Response('ok')
          }
          return jsonResponse(
            makeList({ messages: [makeSummary({ Read: read })] }),
          )
        }
        if (url.includes('/api/v1/message/msg-1/headers')) {
          return jsonResponse(headersFixture)
        }
        if (url.includes('/api/v1/message/msg-1')) return jsonResponse(makeDetail())
        return jsonResponse({}, 404)
      },
    )
    vi.stubGlobal('fetch', fetchMock)
    const readPuts = () =>
      fetchMock.mock.calls
        .filter(
          ([url, init]) =>
            String(url).includes('/api/v1/messages') && init?.method === 'PUT',
        )
        .map(
          ([, init]) =>
            JSON.parse(String(init?.body)) as { IDs: string[]; Read: boolean },
        )
    return { readPuts }
  }

  it('marks a read message as unread and Undo restores it', async () => {
    const { readPuts } = installReadStateMock(true)
    render(
      <>
        <MailboxPage />
        <Toaster />
      </>,
      { wrapper: createTestWrapper({ route: '/?id=msg-1' }) },
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Marcar como no leído' }),
    )

    await waitFor(() => {
      expect(readPuts()[0]).toEqual({ IDs: ['msg-1'], Read: false })
    })
    expect(await screen.findByText('Marcado como no leído')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Volver a la bandeja' }))
    await waitFor(() =>
      expect(screen.getByRole('option')).toHaveAttribute('data-read', 'false'),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))

    await waitFor(() => {
      expect(readPuts()[1]).toEqual({ IDs: ['msg-1'], Read: true })
    })
    await waitFor(() =>
      expect(screen.getByRole('option')).toHaveAttribute('data-read', 'true'),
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
