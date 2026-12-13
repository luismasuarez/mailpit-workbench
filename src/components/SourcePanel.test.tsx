import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createTestWrapper } from '@/test/render'
import { SourcePanel } from './SourcePanel'

describe('SourcePanel', () => {
  it('renders the source chrome in English', () => {
    render(
      <SourcePanel
        code="<p>Hello</p>"
        language="xml"
        label="HTML source"
        downloadHref="/api/v1/message/msg-1/raw"
      />,
      { wrapper: createTestWrapper({ locale: 'en' }) },
    )

    expect(screen.getByText('HTML source')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Download' }),
    ).toHaveAttribute('href', '/api/v1/message/msg-1/raw')
  })

  it('renders the empty state in English', () => {
    render(
      <SourcePanel code="   " language="plaintext" label="Text" />,
      { wrapper: createTestWrapper({ locale: 'en' }) },
    )

    expect(screen.getByText('No content.')).toBeInTheDocument()
  })

  it('keeps the Spanish copy by default', () => {
    render(
      <SourcePanel code="<p>Hola</p>" language="xml" label="HTML fuente" />,
      { wrapper: createTestWrapper() },
    )

    expect(screen.getByRole('button', { name: 'Copiar' })).toBeInTheDocument()
  })
})
