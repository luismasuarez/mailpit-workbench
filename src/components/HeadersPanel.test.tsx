import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { headersFixture } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { HeadersPanel } from './HeadersPanel'

function renderPanel(headers: typeof headersFixture | null, locale: 'en' | 'es' = 'en') {
  return render(<HeadersPanel headers={headers} />, {
    wrapper: createTestWrapper({ locale }),
  })
}

describe('HeadersPanel', () => {
  it('renders the loading state in English', () => {
    renderPanel(null)

    expect(screen.getByText('Loading headers…')).toBeInTheDocument()
  })

  it('renders the filter, value column and copy actions in English', () => {
    renderPanel(headersFixture)

    expect(screen.getByPlaceholderText('Filter headers…')).toBeInTheDocument()
    expect(screen.getByLabelText('Filter headers')).toBeInTheDocument()
    expect(screen.getByText('Value')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Copy From' }),
    ).toBeInTheDocument()
    expect(screen.getByText('from@test.local')).toBeInTheDocument()
  })

  it('renders the empty filter state in English', () => {
    renderPanel(headersFixture)

    fireEvent.change(screen.getByPlaceholderText('Filter headers…'), {
      target: { value: 'nothing-matches' },
    })

    expect(screen.getByText('No headers match.')).toBeInTheDocument()
  })

  it('keeps the Spanish copy by default', () => {
    renderPanel(headersFixture, 'es')

    expect(screen.getByText('Valor')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Filtrar headers…')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Copiar From' }),
    ).toBeInTheDocument()
  })
})
