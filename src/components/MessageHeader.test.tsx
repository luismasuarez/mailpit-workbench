import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeDetail, makeSummary } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { createTranslator } from '@/lib/i18n/translate'
import { MessageHeader, type MessageHeaderProps } from './MessageHeader'

function props(overrides: Partial<MessageHeaderProps> = {}): MessageHeaderProps {
  return {
    summary: makeSummary(),
    detail: makeDetail(),
    read: false,
    onToggleRead: vi.fn(),
    onRequestDelete: vi.fn(),
    onOpenInspector: vi.fn(),
    inspectorOpen: false,
    ...overrides,
  }
}

async function openActionsMenu(label = 'Más acciones del mensaje') {
  fireEvent.pointerDown(
    screen.getByRole('button', { name: label }),
    { button: 0, ctrlKey: false, pointerType: 'mouse' },
  )
  return screen.findByRole('menuitem', { name: 'Reenviar a SMTP…' })
}

describe('MessageHeader release entry point', () => {
  const es = createTranslator('es')

  it('disables release with a reason when relay is not configured', async () => {
    const onRelease = vi.fn()
    render(<MessageHeader {...props({ relayEnabled: false, onRelease })} />, {
      wrapper: createTestWrapper(),
    })

    const item = await openActionsMenu()

    expect(item).toHaveAttribute('aria-disabled', 'true')
    expect(item).toHaveAttribute('title', es('message.release.disabledReason'))
    fireEvent.click(item)
    expect(onRelease).not.toHaveBeenCalled()
  })

  it('opens the release flow when relay is enabled', async () => {
    const onRelease = vi.fn()
    render(<MessageHeader {...props({ relayEnabled: true, onRelease })} />, {
      wrapper: createTestWrapper(),
    })

    const item = await openActionsMenu()

    expect(item).not.toHaveAttribute('aria-disabled')
    fireEvent.click(item)
    expect(onRelease).toHaveBeenCalledWith('msg-1')
  })
})

describe('MessageHeader read toggle', () => {
  const es = createTranslator('es')

  it('marks an unread message as read', () => {
    const onToggleRead = vi.fn()
    render(<MessageHeader {...props({ read: false, onToggleRead })} />, {
      wrapper: createTestWrapper(),
    })

    const button = screen.getByRole('button', { name: 'Marcar como leído' })
    expect(button).not.toHaveAttribute('aria-disabled')
    expect(button).toHaveAttribute('title', 'Marcar como leído')

    fireEvent.click(button)
    expect(onToggleRead).toHaveBeenCalledTimes(1)
  })

  it('marks a read message as unread', () => {
    const onToggleRead = vi.fn()
    render(<MessageHeader {...props({ read: true, onToggleRead })} />, {
      wrapper: createTestWrapper(),
    })

    const button = screen.getByRole('button', { name: es('message.read.markAsUnread') })
    expect(button).not.toBeDisabled()
    expect(button).toHaveAttribute('title', 'Marcar como no leído')

    fireEvent.click(button)
    expect(onToggleRead).toHaveBeenCalledTimes(1)
  })

  it('renders the unread action in English', () => {
    const onToggleRead = vi.fn()
    render(<MessageHeader {...props({ read: true, onToggleRead })} />, {
      wrapper: createTestWrapper({ locale: 'en' }),
    })

    fireEvent.click(screen.getByRole('button', { name: 'Mark as unread' }))
    expect(onToggleRead).toHaveBeenCalledTimes(1)
  })
})

describe('MessageHeader English locale', () => {
  const en = createTranslator('en')

  it('renders the header actions in English', async () => {
    const onBack = vi.fn()
    const onToggleRead = vi.fn()
    const onRequestDelete = vi.fn()
    render(
      <MessageHeader
        {...props({
          onBack,
          onToggleRead,
          onRequestDelete,
          detail: makeDetail({
            ListUnsubscribe: {
              Header: '<mailto:unsub@test.local>',
              HeaderPost: '',
              Links: ['mailto:unsub@test.local'],
              Errors: 'Invalid link.',
            },
          }),
        })}
      />,
      { wrapper: createTestWrapper({ locale: 'en' }) },
    )

    expect(
      screen.getByRole('button', { name: 'Back to inbox' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }))
    expect(onToggleRead).toHaveBeenCalledTimes(1)

    expect(screen.getByText('Subscription')).toBeInTheDocument()
    expect(
      screen.getByLabelText('Subscription with errors: Invalid link.'),
    ).toBeInTheDocument()
    expect(screen.getByText('No project')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Delete message' }))
    expect(onRequestDelete).toHaveBeenCalledTimes(1)
  })

  it('renders the actions menu in English without opening release', async () => {
    const onRelease = vi.fn()
    render(
      <MessageHeader {...props({ relayEnabled: false, onRelease })} />,
      { wrapper: createTestWrapper({ locale: 'en' }) },
    )

    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'More message actions' }),
      { button: 0, ctrlKey: false, pointerType: 'mouse' },
    )

    const release = await screen.findByRole('menuitem', {
      name: 'Release to SMTP…',
    })
    expect(release).toHaveAttribute('aria-disabled', 'true')
    expect(release).toHaveAttribute(
      'title',
      en('message.release.disabledReason'),
    )
    expect(
      screen.getByRole('menuitem', { name: 'Download .eml' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('menuitem', { name: 'Open in Mailpit' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('menuitem', { name: 'Inspector' }),
    ).toBeInTheDocument()

    fireEvent.click(release)
    expect(onRelease).not.toHaveBeenCalled()
  })
})
