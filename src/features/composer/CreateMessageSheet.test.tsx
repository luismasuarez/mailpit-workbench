import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MailpitError } from '@/api/http'
import { keys } from '@/api/keys'
import { Toaster } from '@/components/ui/sonner'
import { createTestQueryClient, createTestWrapper } from '@/test/render'
import { CreateMessageSheet } from './CreateMessageSheet'

const sendMessage = vi.hoisted(() => vi.fn())

vi.mock('@/api/egress', () => ({ sendMessage }))

vi.mock('@/features/instance/queries', () => ({
  useInfo: () => ({
    data: {
      Tags: {
        'wb.project.alfa': 3,
        'wb.project.beta': 1,
        bug: 2,
        checkout: 1,
      },
    },
  }),
}))

function LocationProbe() {
  const location = useLocation()
  return (
    <output data-testid="location">{`${location.pathname}${location.search}`}</output>
  )
}

function Harness({ defaultProjectTag }: { defaultProjectTag?: string | null }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <CreateMessageSheet
        open={open}
        onOpenChange={setOpen}
        defaultProjectTag={defaultProjectTag}
      />
      <Toaster />
      <LocationProbe />
    </>
  )
}

function renderSheet(defaultProjectTag?: string | null) {
  const queryClient = createTestQueryClient()
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
  render(<Harness defaultProjectTag={defaultProjectTag} />, {
    wrapper: createTestWrapper({ queryClient }),
  })
  return { queryClient, invalidateSpy }
}

function addRecipient(label: string, email: string) {
  const input = screen.getByRole('textbox', { name: label })
  fireEvent.change(input, { target: { value: email } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

function fillMinimum() {
  fireEvent.change(screen.getByRole('textbox', { name: 'From' }), {
    target: { value: 'from@test.local' },
  })
  addRecipient('To', 'to@test.local')
  fireEvent.change(screen.getByRole('textbox', { name: 'Texto' }), {
    target: { value: 'Cuerpo del mensaje' },
  })
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Crear mensaje' }))
}

beforeEach(() => {
  sendMessage.mockReset()
})

afterEach(() => {
  toast.dismiss()
})

describe('CreateMessageSheet', () => {
  it('renders the title, subtitle and sections', () => {
    renderSheet()

    expect(
      screen.getByRole('heading', { name: 'Crear mensaje' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Se guarda directamente en Mailpit; no pasa por SMTP ni por chaos',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Destinatarios')).toBeInTheDocument()
    expect(screen.getByText('Contenido')).toBeInTheDocument()
    expect(screen.getByText('Metadatos')).toBeInTheDocument()
  })

  it('shows inline validation and does not call the API with an empty form', async () => {
    renderSheet()

    submit()

    expect(await screen.findByText('Introduce un email.')).toBeInTheDocument()
    expect(
      screen.getByText('Añade al menos un destinatario.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Escribe el texto o el HTML del mensaje.'),
    ).toBeInTheDocument()
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('preselects the project from the active mailbox tag', () => {
    renderSheet('wb.project.alfa')

    expect(screen.getByRole('combobox', { name: 'Proyecto' })).toHaveTextContent(
      'Alfa',
    )
  })

  it('validates a recipient chip before adding it', () => {
    renderSheet()

    const input = screen.getByRole('textbox', { name: 'To' })
    fireEvent.change(input, { target: { value: 'no-es-un-email' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(screen.getByText('Introduce un email válido.')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Quitar no-es-un-email' }),
    ).toBeNull()
  })

  it('keeps the Text and HTML values when switching tabs', () => {
    renderSheet()

    fireEvent.change(screen.getByRole('textbox', { name: 'Texto' }), {
      target: { value: 'Texto plano' },
    })

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'HTML' }), {
      button: 0,
      ctrlKey: false,
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'HTML' }), {
      target: { value: '<p>HTML</p>' },
    })

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Texto' }), {
      button: 0,
      ctrlKey: false,
    })

    expect(screen.getByRole('textbox', { name: 'Texto' })).toHaveValue(
      'Texto plano',
    )
    expect(screen.getByRole('textbox', { name: 'HTML' })).toHaveValue(
      '<p>HTML</p>',
    )
  })

  it('rejects a hand-written project tag in the free tags field', async () => {
    renderSheet()

    const tags = screen.getByRole('textbox', { name: 'Otros tags' })
    fireEvent.change(tags, { target: { value: 'wb.project.beta' } })
    fireEvent.keyDown(tags, { key: 'Enter' })

    expect(
      await screen.findByText(
        'Los tags de proyecto (wb.project.*) se eligen en el campo Proyecto.',
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Quitar wb.project.beta' })).toBeNull()
  })

  it('submits the expected SendRequest, closes, toasts and invalidates', async () => {
    sendMessage.mockResolvedValue({ ID: 'msg-new' })
    const { invalidateSpy } = renderSheet('wb.project.alfa')

    fillMinimum()
    fireEvent.change(screen.getByRole('textbox', { name: 'Subject' }), {
      target: { value: 'Fixture de checkout' },
    })
    const tags = screen.getByRole('textbox', { name: 'Otros tags' })
    fireEvent.change(tags, { target: { value: 'bug' } })
    fireEvent.keyDown(tags, { key: 'Enter' })

    submit()

    await waitFor(() =>
      expect(sendMessage).toHaveBeenCalledWith({
        From: { Email: 'from@test.local' },
        To: [{ Email: 'to@test.local' }],
        Subject: 'Fixture de checkout',
        Text: 'Cuerpo del mensaje',
        Tags: ['wb.project.alfa', 'bug'],
      }),
    )

    expect(await screen.findByText('Mensaje creado')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: keys.allMessages })
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: keys.info })

    fireEvent.click(screen.getByRole('button', { name: 'Ver mensaje' }))

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(
        '/?id=msg-new',
      ),
    )
  })

  it.each([
    [413, 'El mensaje supera el tamaño máximo de Mailpit.'],
    [503, 'Mailpit está ocupado. Reintenta en unos segundos.'],
  ])('keeps the form open and shows the %i error', async (status, message) => {
    sendMessage.mockRejectedValue(new MailpitError(status, 'server error'))
    renderSheet()

    fillMinimum()
    submit()

    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'From' })).toHaveValue(
      'from@test.local',
    )
    expect(screen.getByRole('textbox', { name: 'Texto' })).toHaveValue(
      'Cuerpo del mensaje',
    )
  })
})
