import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeDetail, makeSummary } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { RELAY_DISABLED_REASON } from '@/lib/releaseCopy'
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

async function openActionsMenu() {
  fireEvent.pointerDown(
    screen.getByRole('button', { name: 'Más acciones del mensaje' }),
    { button: 0, ctrlKey: false, pointerType: 'mouse' },
  )
  return screen.findByRole('menuitem', { name: 'Reenviar a SMTP…' })
}

describe('MessageHeader release entry point', () => {
  it('disables release with a reason when relay is not configured', async () => {
    const onRelease = vi.fn()
    render(<MessageHeader {...props({ relayEnabled: false, onRelease })} />, {
      wrapper: createTestWrapper(),
    })

    const item = await openActionsMenu()

    expect(item).toHaveAttribute('aria-disabled', 'true')
    expect(item).toHaveAttribute('title', RELAY_DISABLED_REASON)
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
