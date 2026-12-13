import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MessagePreview, type MessagePreviewProps } from './MessagePreview'
import { createTestWrapper } from '@/test/render'
import { headersFixture, makeDetail, makeSummary } from '@/test/fixtures'

function props(overrides: Partial<MessagePreviewProps> = {}): MessagePreviewProps {
  return {
    summary: makeSummary(),
    detail: makeDetail(),
    headers: headersFixture,
    loading: false,
    error: null,
    previewKey: 0,
    read: false,
    tab: 'preview',
    source: 'rendered',
    device: 'desktop',
    sourceCode: null,
    sourceLoading: false,
    sourceError: null,
    onTabChange: vi.fn(),
    onSourceChange: vi.fn(),
    onDeviceChange: vi.fn(),
    onToggleRead: vi.fn(),
    onRequestDelete: vi.fn(),
    onOpenInspector: vi.fn(),
    inspectorOpen: false,
    onRefresh: vi.fn(),
    onRetry: vi.fn(),
    onRetrySource: vi.fn(),
    ...overrides,
  }
}

function renderPreview(
  overrides: Partial<MessagePreviewProps> = {},
  options: { locale?: 'en' | 'es' } = {},
) {
  return render(<MessagePreview {...props(overrides)} />, {
    wrapper: createTestWrapper({ locale: options.locale }),
  })
}

describe('MessagePreview remote images', () => {
  it('keeps remote images blocked by default', () => {
    renderPreview()

    expect(screen.getByText('Imágenes remotas bloqueadas')).toBeInTheDocument()
    expect(
      screen.getByTitle('Vista previa del correo Mensaje de prueba'),
    ).toHaveAttribute('src', '/view/msg-1.html?embed=1')
  })

  it('loads remote images only after the explicit action', () => {
    renderPreview()

    fireEvent.click(screen.getByRole('button', { name: 'Cargar imágenes' }))

    expect(screen.getByText('Imágenes remotas cargadas')).toBeInTheDocument()
    expect(
      screen.getByTitle('Vista previa del correo Mensaje de prueba'),
    ).toHaveAttribute('src', '/view/msg-1.html?embed=1&allowremote=1')
  })

  it('resets the permission when the message or the preview key changes', () => {
    const view = renderPreview()

    fireEvent.click(screen.getByRole('button', { name: 'Cargar imágenes' }))
    expect(
      screen.getByTitle('Vista previa del correo Mensaje de prueba'),
    ).toHaveAttribute('src', '/view/msg-1.html?embed=1&allowremote=1')

    view.rerender(
      <MessagePreview
        {...props({
          summary: makeSummary({ ID: 'msg-2' }),
          detail: makeDetail({ ID: 'msg-2' }),
        })}
      />,
    )
    expect(
      screen.getByTitle('Vista previa del correo Mensaje de prueba'),
    ).toHaveAttribute('src', '/view/msg-2.html?embed=1')

    fireEvent.click(screen.getByRole('button', { name: 'Cargar imágenes' }))
    expect(
      screen.getByTitle('Vista previa del correo Mensaje de prueba'),
    ).toHaveAttribute('src', '/view/msg-2.html?embed=1&allowremote=1')

    view.rerender(
      <MessagePreview
        {...props({
          summary: makeSummary({ ID: 'msg-2' }),
          detail: makeDetail({ ID: 'msg-2' }),
          previewKey: 1,
        })}
      />,
    )
    expect(
      screen.getByTitle('Vista previa del correo Mensaje de prueba'),
    ).toHaveAttribute('src', '/view/msg-2.html?embed=1')
  })
})

describe('MessagePreview detail tabs', () => {
  it('always shows Checks in the message tab order, even without HTML', () => {
    renderPreview({ detail: makeDetail({ HTML: '' }) })

    expect(
      screen.getAllByRole('tab').map((tab) => tab.textContent),
    ).toEqual(['Vista previa', 'Headers', 'Checks', 'Adjuntos'])
  })
})

describe('MessagePreview English locale', () => {
  it('renders the tabs and source selector in English', async () => {
    renderPreview({}, { locale: 'en' })

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Preview',
      'Headers',
      'Checks',
      'Attachments',
    ])

    fireEvent.pointerDown(
      screen.getByRole('combobox', { name: 'Message source' }),
      { button: 0, ctrlKey: false, pointerType: 'mouse' },
    )

    expect(
      await screen.findByRole('option', { name: 'Rendered' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('option', { name: 'HTML source' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Text' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Raw' })).toBeInTheDocument()
  })

  it('renders the remote image controls in English', () => {
    renderPreview({}, { locale: 'en' })

    expect(screen.getByText('Remote images blocked')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Refresh preview' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Load images' }))

    expect(screen.getByText('Remote images loaded')).toBeInTheDocument()
    expect(
      screen.getByTitle('Email preview Mensaje de prueba'),
    ).toHaveAttribute('src', '/view/msg-1.html?embed=1&allowremote=1')
    expect(screen.getByText(/Sandbox preview ·/)).toBeInTheDocument()
  })

  it('renders the empty state in English', () => {
    renderPreview(
      { summary: null, detail: null, loading: false },
      { locale: 'en' },
    )

    expect(screen.getByText('Select a message')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Choose an email from the list to view its content, headers and attachments.',
      ),
    ).toBeInTheDocument()
  })

  it('renders the error state in English', () => {
    renderPreview(
      { error: 'Could not connect to Mailpit.' },
      { locale: 'en' },
    )

    expect(
      screen.getByText('Could not open the message'),
    ).toBeInTheDocument()
  })
})

describe('MessagePreview source modes', () => {
  it('offers Renderizado, HTML fuente, Texto and Raw', async () => {
    renderPreview()

    fireEvent.pointerDown(
      screen.getByRole('combobox', { name: 'Fuente del mensaje' }),
      { button: 0, ctrlKey: false, pointerType: 'mouse' },
    )

    expect(await screen.findByRole('option', { name: 'Renderizado' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'HTML fuente' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Texto' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Raw' })).toBeInTheDocument()
  })

  it('shows a retryable error when the source request fails', () => {
    const onRetrySource = vi.fn()
    renderPreview({
      source: 'text',
      sourceError: 'No se pudo conectar con Mailpit.',
      onRetrySource,
    })

    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pudo conectar con Mailpit.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(onRetrySource).toHaveBeenCalledTimes(1)
  })

  it('renders raw source with its .eml download', async () => {
    renderPreview({ source: 'raw', sourceCode: 'From: from@test.local\nSubject: Hola' })

    expect(await screen.findByText(/From: from@test.local/)).toBeInTheDocument()
    expect(screen.getAllByText('Raw').length).toBeGreaterThan(0)
    expect(await screen.findByRole('link', { name: 'Descargar .eml' })).toHaveAttribute(
      'href',
      '/api/v1/message/msg-1/raw',
    )
  })
})
