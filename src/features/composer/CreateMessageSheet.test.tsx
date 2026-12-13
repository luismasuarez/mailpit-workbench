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
import {
  CONTENT_ID_REQUIRED,
  duplicateHeaderMessage,
  HEADER_KEY_INVALID,
  HEADER_VALUE_REQUIRED,
  restrictedHeaderMessage,
} from './schema'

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

function renderSheet(
  defaultProjectTag?: string | null,
  locale?: 'en' | 'es',
) {
  const queryClient = createTestQueryClient()
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
  render(<Harness defaultProjectTag={defaultProjectTag} />, {
    wrapper: createTestWrapper({ queryClient, locale }),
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

function addHeader(key: string, value: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Añadir header' }))
  const keys = screen.getAllByRole('textbox', { name: 'Clave' })
  const values = screen.getAllByRole('textbox', { name: 'Valor' })
  fireEvent.change(keys[keys.length - 1], { target: { value: key } })
  fireEvent.change(values[values.length - 1], { target: { value: value } })
}

function attachFile(name: string, content: string, type: string) {
  const file = new File([content], name, { type })
  fireEvent.change(screen.getByLabelText('Seleccionar archivos adjuntos'), {
    target: { files: [file] },
  })
  return file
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
    expect(screen.getByText('Headers')).toBeInTheDocument()
    expect(screen.getByText('Adjuntos')).toBeInTheDocument()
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

  it('adds custom headers to the payload', async () => {
    sendMessage.mockResolvedValue({ ID: 'msg-headers' })
    renderSheet()

    fillMinimum()
    addHeader('X-Env', 'smoke')
    submit()

    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1))
    expect(sendMessage.mock.calls[0][0]).toMatchObject({
      Headers: { 'X-Env': 'smoke' },
    })
  })

  it('shows an inline error for an invalid header key and blocks the send', async () => {
    renderSheet()

    fillMinimum()
    addHeader('X:Env', 'smoke')

    expect(screen.getByText(HEADER_KEY_INVALID)).toBeInTheDocument()
    expect(screen.getByText(HEADER_KEY_INVALID)).toHaveAttribute('role', 'alert')

    submit()
    await waitFor(() => expect(sendMessage).not.toHaveBeenCalled())
  })

  it('shows an inline error for an empty header value', () => {
    renderSheet()

    addHeader('X-Env', '')

    expect(screen.getByText(HEADER_VALUE_REQUIRED)).toBeInTheDocument()
  })

  it('rejects duplicate header keys case-insensitively', () => {
    renderSheet()

    addHeader('X-Env', 'smoke')
    addHeader('x-env', 'other')

    expect(screen.getByText(duplicateHeaderMessage('x-env'))).toBeInTheDocument()
  })

  it('rejects restricted headers case-insensitively, including Date and X-Tags', () => {
    renderSheet()

    addHeader('DaTe', '2026-12-11')
    expect(
      screen.getByText(restrictedHeaderMessage('DaTe') as string),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Quitar header DaTe' }))
    addHeader('X-TAGS', 'tag')
    expect(
      screen.getByText(restrictedHeaderMessage('X-TAGS') as string),
    ).toBeInTheDocument()
  })

  it('removes a header row without touching the others', () => {
    renderSheet()

    addHeader('X-Env', 'smoke')
    addHeader('X-Trace', 'abc')

    fireEvent.click(screen.getByRole('button', { name: 'Quitar header X-Env' }))

    expect(screen.queryByDisplayValue('X-Env')).toBeNull()
    expect(screen.getByDisplayValue('X-Trace')).toBeInTheDocument()
  })

  it('reads an attachment as base64 and sends Filename, ContentType and Content', async () => {
    sendMessage.mockResolvedValue({ ID: 'msg-attachment' })
    renderSheet()

    fillMinimum()
    attachFile('nota.txt', 'hola', 'text/plain')
    expect(await screen.findByText('nota.txt')).toBeInTheDocument()
    submit()

    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1))
    const request = sendMessage.mock.calls[0][0] as {
      Attachments?: Array<{
        Filename: string
        ContentType: string
        ContentID?: string
        Content: string
      }>
    }
    const attachment = request.Attachments?.[0]

    expect(attachment).toMatchObject({
      Filename: 'nota.txt',
      ContentType: 'text/plain',
    })
    expect(attachment?.Content).toMatch(/^data:text\/plain;base64,/)
    expect(atob(attachment?.Content.split(',')[1] ?? '')).toBe('hola')
  })

  it('requires an editable ContentID for inline images', async () => {
    sendMessage.mockResolvedValue({ ID: 'msg-inline' })
    renderSheet()

    fillMinimum()
    attachFile('logo.png', 'png-bytes', 'image/png')
    expect(await screen.findByText('logo.png')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('switch', { name: 'Inline' }))
    const contentId = screen.getByRole('textbox', { name: 'ContentID' })
    expect(contentId).toHaveValue('logo')

    fireEvent.change(contentId, { target: { value: '   ' } })
    submit()

    expect(await screen.findByText(CONTENT_ID_REQUIRED)).toBeInTheDocument()
    expect(sendMessage).not.toHaveBeenCalled()

    fireEvent.change(contentId, { target: { value: 'logo-cid' } })
    submit()

    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1))
    expect(sendMessage.mock.calls[0][0]).toMatchObject({
      Attachments: [
        {
          Filename: 'logo.png',
          ContentType: 'image/png',
          ContentID: 'logo-cid',
        },
      ],
    })
  })

  it('does not offer inline for non-image attachments', async () => {
    renderSheet()

    attachFile('nota.txt', 'hola', 'text/plain')
    expect(await screen.findByText('nota.txt')).toBeInTheDocument()

    expect(screen.queryByRole('switch', { name: 'Inline' })).toBeNull()
    expect(screen.queryByRole('textbox', { name: 'ContentID' })).toBeNull()
  })

  it('removes an attachment and omits Attachments from the payload', async () => {
    sendMessage.mockResolvedValue({ ID: 'msg-no-attachment' })
    renderSheet()

    fillMinimum()
    attachFile('nota.txt', 'hola', 'text/plain')
    expect(await screen.findByText('nota.txt')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Quitar nota.txt' }))

    expect(screen.queryByText('nota.txt')).toBeNull()
    expect(
      screen.getByLabelText('Seleccionar archivos adjuntos'),
    ).toBeInTheDocument()

    submit()

    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1))
    expect(sendMessage.mock.calls[0][0]).not.toHaveProperty('Attachments')
  })

  it('keeps attachments and the form open after a 413', async () => {
    sendMessage.mockRejectedValue(new MailpitError(413, 'too large'))
    renderSheet()

    fillMinimum()
    attachFile('nota.txt', 'hola', 'text/plain')
    expect(await screen.findByText('nota.txt')).toBeInTheDocument()

    submit()

    expect(
      await screen.findByText('El mensaje supera el tamaño máximo de Mailpit.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('nota.txt')).toBeInTheDocument()
    expect(screen.getByText('Adjuntos: 4 B')).toBeInTheDocument()
  })
})

describe('CreateMessageSheet (en)', () => {
  it('renders the title, subtitle and sections in English', () => {
    renderSheet(undefined, 'en')

    expect(
      screen.getByRole('heading', { name: 'New message' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'It is saved directly in Mailpit; it does not go through SMTP or chaos',
      ),
    ).toBeInTheDocument()
    for (const section of [
      'Recipients',
      'Content',
      'Metadata',
      'Headers',
      'Attachments',
    ]) {
      expect(screen.getByText(section)).toBeInTheDocument()
    }
  })

  it('shows English inline validation and does not call the API', async () => {
    renderSheet(undefined, 'en')

    fireEvent.click(screen.getByRole('button', { name: 'Create message' }))

    expect(await screen.findByText('Enter an email.')).toBeInTheDocument()
    expect(screen.getByText('Add at least one recipient.')).toBeInTheDocument()
    expect(
      screen.getByText('Write the message text or HTML.'),
    ).toBeInTheDocument()
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('preselects the project from the active mailbox tag', () => {
    renderSheet('wb.project.alfa', 'en')

    expect(screen.getByRole('combobox', { name: 'Project' })).toHaveTextContent(
      'Alfa',
    )
  })

  it('rejects a hand-written project tag with the English error', () => {
    renderSheet(undefined, 'en')

    const tags = screen.getByRole('textbox', { name: 'Other tags' })
    fireEvent.change(tags, { target: { value: 'wb.project.beta' } })
    fireEvent.keyDown(tags, { key: 'Enter' })

    expect(
      screen.getByText(
        'Project tags (wb.project.*) are chosen in the Project field.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Remove wb.project.beta' }),
    ).toBeNull()
  })

  it('localizes the recipient chip actions', () => {
    renderSheet(undefined, 'en')

    const to = screen.getByRole('textbox', { name: 'To' })
    fireEvent.change(to, { target: { value: 'to@test.local' } })
    fireEvent.keyDown(to, { key: 'Enter' })

    expect(
      screen.getByRole('button', { name: 'Remove to@test.local' }),
    ).toBeInTheDocument()
  })

  it('shows English header errors and remove labels', () => {
    renderSheet(undefined, 'en')

    fireEvent.click(screen.getByRole('button', { name: 'Add header' }))
    const headerKeys = screen.getAllByRole('textbox', { name: 'Key' })
    const headerValues = screen.getAllByRole('textbox', { name: 'Value' })
    fireEvent.change(headerKeys[0], { target: { value: 'DaTe' } })
    fireEvent.change(headerValues[0], {
      target: { value: '2026-12-11' },
    })

    expect(
      screen.getByText(
        'Mailpit sets “Date” when creating the message; it cannot be defined.',
      ),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove header DaTe' }))

    expect(screen.queryByDisplayValue('DaTe')).toBeNull()
  })
})
