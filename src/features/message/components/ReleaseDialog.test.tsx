import { useState } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MailpitError } from '@/api/http'
import { Toaster } from '@/components/ui/sonner'
import { createTestWrapper } from '@/test/render'
import { createTranslator } from '@/lib/i18n/translate'
import type { ReleaseRelayConfig } from '../lib/releaseChanges'
import { ReleaseDialog } from './ReleaseDialog'

const releaseMessage = vi.hoisted(() => vi.fn())

vi.mock('@/api/egress', () => ({ releaseMessage }))

const relayEnabled: ReleaseRelayConfig = {
  relayEnabled: true,
  smtpServer: 'smtp.test.local:25',
  returnPath: 'bounce@test.local',
  allowedRecipients: '*@test.local',
  blockedRecipients: 'blocked@test.local',
  overrideFrom: 'override@test.local',
  preserveMessageIDs: true,
}

const relayDisabled: ReleaseRelayConfig = {
  ...relayEnabled,
  relayEnabled: false,
  smtpServer: '',
  returnPath: '',
  allowedRecipients: '',
  blockedRecipients: '',
  overrideFrom: '',
  preserveMessageIDs: false,
}

function Harness({ relay }: { relay: ReleaseRelayConfig }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <ReleaseDialog
        open={open}
        messageId="msg-1"
        relay={relay}
        onOpenChange={setOpen}
      />
      <Toaster />
    </>
  )
}

function renderDialog(
  relay: ReleaseRelayConfig = relayEnabled,
  locale: 'en' | 'es' = 'es',
) {
  render(<Harness relay={relay} />, {
    wrapper: createTestWrapper({ locale }),
  })
}

function recipientsField() {
  return screen.getByRole('textbox', { name: 'Destinatarios' })
}

function typeRecipients(value: string) {
  fireEvent.change(recipientsField(), { target: { value } })
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Reenviar' }))
}

beforeEach(() => {
  releaseMessage.mockReset()
  releaseMessage.mockResolvedValue(undefined)
})

afterEach(() => {
  toast.dismiss()
})

describe('ReleaseDialog', () => {
  const es = createTranslator('es')

  it('blocks release and links to settings when relay is disabled', () => {
    renderDialog(relayDisabled)

    expect(screen.getByText('Relay no configurado')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Ir a Ajustes › Entrega' }),
    ).toHaveAttribute('href', '/ajustes/entrega')
    expect(
      screen.queryByRole('button', { name: 'Reenviar' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('textbox', { name: 'Destinatarios' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument()
  })

  it('shows the relay summary, the change list and the no-undo notice', () => {
    renderDialog()

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-describedby')
    expect(screen.getByRole('heading', { name: 'Relay' })).toBeInTheDocument()
    expect(screen.getByText('smtp.test.local:25')).toBeInTheDocument()
    expect(screen.getByText('bounce@test.local')).toBeInTheDocument()
    expect(screen.getByText('*@test.local')).toBeInTheDocument()
    expect(screen.getByText('blocked@test.local')).toBeInTheDocument()
    expect(screen.getByText('override@test.local')).toBeInTheDocument()
    expect(screen.getByText('Sí')).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { name: 'Qué cambia' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Se reescribe con la fecha y hora del reenvío.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Se elimina; no se reenvía la copia oculta.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Se conserva el Message-ID original.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Se fuerza a bounce@test.local.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Se sustituye por override@test.local.'),
    ).toBeInTheDocument()

    expect(screen.getByText(es('message.release.noUndo'))).toBeInTheDocument()
    expect(
      screen.getByText(/Mailpit puede tener auto-relay activo/),
    ).toBeInTheDocument()
    expect(screen.queryByText(/no ha salido/i)).not.toBeInTheDocument()
  })

  it('explains that Message-ID is rewritten when preservation is off', () => {
    renderDialog({
      ...relayEnabled,
      preserveMessageIDs: false,
      returnPath: '',
      overrideFrom: '',
    })

    expect(
      screen.getByText('Se reescribe con un Message-ID nuevo.'),
    ).toBeInTheDocument()
    expect(
      screen.queryByText('Se conserva el Message-ID original.'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText(/Se fuerza a bounce@test.local/),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText(/Se sustituye por override@test.local/),
    ).not.toBeInTheDocument()
  })

  it('shows empty relay values as an em dash', () => {
    renderDialog({
      ...relayEnabled,
      returnPath: '',
      allowedRecipients: '',
      blockedRecipients: '',
      overrideFrom: '',
    })

    expect(screen.getAllByText('—')).toHaveLength(4)
  })

  it('focuses the recipients field when the dialog opens', async () => {
    renderDialog()

    await waitFor(() => expect(recipientsField()).toHaveFocus())
  })

  it('closes with Escape without sending', async () => {
    renderDialog()

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    })

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(releaseMessage).not.toHaveBeenCalled()
  })

  it('requires at least one recipient and does not call the API', async () => {
    renderDialog()

    submit()

    expect(
      await screen.findByText(es('message.release.error.required')),
    ).toHaveAttribute('role', 'alert')
    expect(releaseMessage).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('rejects invalid recipients and does not call the API', async () => {
    renderDialog()

    typeRecipients('uno@test.local, no-es-email')
    submit()

    expect(
      await screen.findByText(es('message.release.error.invalid')),
    ).toHaveAttribute('role', 'alert')
    expect(recipientsField()).toHaveAttribute('aria-invalid', 'true')
    expect(releaseMessage).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('sends the deduplicated To array, toasts "Aceptado" and closes', async () => {
    renderDialog()

    typeRecipients('uno@test.local, dos@test.local\nuno@test.local')
    submit()

    await waitFor(() =>
      expect(releaseMessage).toHaveBeenCalledWith('msg-1', [
        'uno@test.local',
        'dos@test.local',
      ]),
    )
    expect(
      await screen.findByText('Aceptado por smtp.test.local:25'),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(screen.queryByText(/entregado/i)).not.toBeInTheDocument()
  })

  it('keeps the dialog open with the server error and allows a manual retry', async () => {
    releaseMessage.mockRejectedValue(new MailpitError(503, 'busy'))
    renderDialog()

    typeRecipients('uno@test.local')
    submit()

    const dialog = screen.getByRole('dialog')
    const alert = await within(dialog).findByRole('alert')
    expect(alert).toHaveTextContent(
      'Mailpit está ocupado. Reintenta en unos segundos.',
    )
    expect(dialog).toBeInTheDocument()
    expect(recipientsField()).toHaveValue('uno@test.local')
    expect(releaseMessage).toHaveBeenCalledTimes(1)

    submit()

    await waitFor(() => expect(releaseMessage).toHaveBeenCalledTimes(2))
  })

  it('renders the release flow in English', () => {
    renderDialog(relayEnabled, 'en')

    expect(
      screen.getByRole('heading', { name: 'Release to a real SMTP server' }),
    ).toBeInTheDocument()
    const recipients = screen.getByRole('textbox', { name: 'Recipients' })
    expect(recipients).toBeInTheDocument()
    expect(screen.getByText('No valid recipients.')).toBeInTheDocument()
    fireEvent.change(recipients, { target: { value: 'one@test.local' } })
    expect(screen.getByText('1 valid recipient.')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'What changes' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Rewritten with the release date and time.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Yes')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Release' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Cancel' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Reenviar' }),
    ).not.toBeInTheDocument()
  })
})
