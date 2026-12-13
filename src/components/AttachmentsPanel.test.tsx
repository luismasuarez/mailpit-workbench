import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AttachmentsPanel } from './AttachmentsPanel'
import type { MailpitAttachment } from '@/api/types'
import { makeAttachment } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'

const image = makeAttachment({
  PartID: '2',
  FileName: 'foto.png',
  ContentType: 'image/png',
  Size: 2048,
  Checksums: {
    MD5: 'md5-value',
    SHA1: 'sha1-value',
    SHA256: 'sha256-value',
  },
})

const pdf = makeAttachment({
  PartID: '3',
  FileName: 'documento.pdf',
  ContentType: 'application/pdf',
  Size: 4096,
})

const binary = makeAttachment({
  PartID: '4',
  FileName: 'binario.bin',
  ContentType: 'application/octet-stream',
  Size: 512,
})

let writeText: ReturnType<typeof vi.fn>

function renderPanel(
  attachments: MailpitAttachment[],
  locale?: 'en' | 'es',
) {
  render(<AttachmentsPanel messageId="msg-1" attachments={attachments} />, {
    wrapper: createTestWrapper({ locale }),
  })
}

beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
})

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: undefined,
  })
  vi.unstubAllGlobals()
})

describe('AttachmentsPanel', () => {
  it('renders 56px rows and a thumbnail only for images', () => {
    renderPanel([image, pdf])

    expect(screen.getByText('foto.png')).toBeInTheDocument()
    expect(screen.getByText(/image\/png/)).toBeInTheDocument()
    expect(screen.getByText('documento.pdf')).toBeInTheDocument()

    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveClass('h-14')

    const thumbnail = document.querySelector('img')
    expect(thumbnail).toHaveAttribute(
      'src',
      '/api/v1/message/msg-1/part/2/thumb',
    )
    expect(thumbnail).toHaveAttribute('loading', 'lazy')

    const images = document.querySelectorAll('img')
    expect(images).toHaveLength(1)
  })

  it('opens the preview sheet with checksums and a download action', async () => {
    renderPanel([image])

    fireEvent.click(screen.getByRole('button', { name: 'Previsualizar foto.png' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'foto.png' })).toBeInTheDocument()
    expect(
      within(dialog).getByRole('img', { name: 'Vista previa de foto.png' }),
    ).toHaveAttribute('src', '/api/v1/message/msg-1/part/2')

    expect(within(dialog).getByText('md5-value')).toBeInTheDocument()
    expect(within(dialog).getByText('sha1-value')).toBeInTheDocument()
    expect(within(dialog).getByText('sha256-value')).toBeInTheDocument()

    expect(within(dialog).getByRole('link', { name: /Descargar foto\.png/ })).toHaveAttribute(
      'href',
      '/api/v1/message/msg-1/part/2',
    )
  })

  it('copies a checksum from the sheet', async () => {
    renderPanel([image])

    fireEvent.click(screen.getByRole('button', { name: 'Previsualizar foto.png' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Copiar SHA256' }))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('sha256-value'))
    expect(within(dialog).getByRole('button', { name: 'SHA256 copiado' })).toBeInTheDocument()
  })

  it('keeps the download accessible in the row and offers checksum copy in the menu', async () => {
    renderPanel([image])

    expect(screen.getByRole('link', { name: 'Descargar foto.png' })).toHaveAttribute(
      'href',
      '/api/v1/message/msg-1/part/2',
    )
    expect(screen.getByRole('link', { name: 'Descargar foto.png' })).toHaveAttribute(
      'download',
    )

    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Acciones de foto.png' }),
      { button: 0, ctrlKey: false, pointerType: 'mouse' },
    )

    fireEvent.click(await screen.findByRole('menuitem', { name: 'Copiar checksum' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('sha256-value'))

    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Acciones de foto.png' }),
      { button: 0, ctrlKey: false, pointerType: 'mouse' },
    )
    expect(
      await screen.findByRole('menuitem', { name: 'Previsualizar' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Descargar' })).toBeInTheDocument()
  })

  it('previews PDFs in a sandboxed iframe and explains unsupported types', async () => {
    renderPanel([pdf, binary])

    fireEvent.click(screen.getByRole('button', { name: 'Previsualizar documento.pdf' }))
    const dialog = await screen.findByRole('dialog')
    const frame = within(dialog).getByTitle('Vista previa de documento.pdf')
    expect(frame.tagName).toBe('IFRAME')
    expect(frame).toHaveAttribute('src', '/api/v1/message/msg-1/part/3')
    expect(frame.getAttribute('sandbox')).toBe('')
    fireEvent.click(within(dialog).getByRole('button', { name: /Close|Cerrar/ }))

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Previsualizar binario.bin' }))
    const binaryDialog = await screen.findByRole('dialog')
    expect(within(binaryDialog).getByText('Sin vista previa')).toBeInTheDocument()
    expect(
      within(binaryDialog).getByRole('link', { name: /Descargar binario\.bin/ }),
    ).toHaveAttribute('href', '/api/v1/message/msg-1/part/4')
  })

  it('renders the panel and the preview sheet in English', async () => {
    renderPanel([image], 'en')

    expect(
      screen.getByRole('button', { name: 'Preview foto.png' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Download foto.png' }),
    ).toHaveAttribute('href', '/api/v1/message/msg-1/part/2')
    expect(
      screen.getByRole('button', { name: 'Actions for foto.png' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Preview foto.png' }))
    const dialog = await screen.findByRole('dialog')

    expect(within(dialog).getByText('Integrity')).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Copy SHA256' }),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByRole('link', { name: 'Download foto.png' }),
    ).toHaveAttribute('href', '/api/v1/message/msg-1/part/2')
  })
})
