import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestWrapper } from '@/test/render'
import { RouteErrorBoundary } from './RouteErrorBoundary'

const routerMocks = vi.hoisted(() => ({
  error: undefined as unknown,
}))

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useRouteError: () => routerMocks.error,
    useNavigate: () => vi.fn(),
  }
})

function renderBoundary(locale: 'es' | 'en') {
  return render(<RouteErrorBoundary />, {
    wrapper: createTestWrapper({ locale }),
  })
}

describe('RouteErrorBoundary', () => {
  afterEach(() => {
    routerMocks.error = undefined
  })

  it('renders the Spanish copy for an unknown error', () => {
    renderBoundary('es')

    expect(screen.getByText('No se pudo cargar la aplicación')).toBeInTheDocument()
    expect(screen.getByText('Error desconocido.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volver al inicio' })).toBeInTheDocument()
  })

  it('shows the route status in Spanish', () => {
    routerMocks.error = {
      status: 404,
      statusText: 'Not Found',
      internal: true,
      data: null,
    }

    renderBoundary('es')

    expect(screen.getByText('404 Not Found')).toBeInTheDocument()
  })

  it('shows the thrown message in Spanish when there is one', () => {
    routerMocks.error = new Error('boom')

    renderBoundary('es')

    expect(screen.getByText('boom')).toBeInTheDocument()
  })

  it('renders the English copy for an unknown error', () => {
    renderBoundary('en')

    expect(screen.getByText('Could not load the application')).toBeInTheDocument()
    expect(screen.getByText('Unknown error.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back to home' })).toBeInTheDocument()
  })

  it('shows the route status in English', () => {
    routerMocks.error = {
      status: 500,
      statusText: 'Server Error',
      internal: true,
      data: null,
    }

    renderBoundary('en')

    expect(screen.getByText('500 Server Error')).toBeInTheDocument()
  })
})
