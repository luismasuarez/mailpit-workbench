import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PREFS_STORAGE_KEY } from '@/lib/prefs'
import { jsonResponse, makeInfo, makeWebUi } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { SettingsPage } from './SettingsPage'

function renderSettings(route = '/ajustes/apariencia') {
  return render(
    <Routes>
      <Route path="/ajustes/:section" element={<SettingsPage />} />
    </Routes>,
    { wrapper: createTestWrapper({ route }) },
  )
}

function storedPreferences() {
  return JSON.parse(window.localStorage.getItem(PREFS_STORAGE_KEY) ?? '{}')
}

async function chooseOption(triggerName: string, optionName: string) {
  const trigger = screen.getByRole('combobox', { name: triggerName })
  fireEvent.pointerDown(trigger, {
    button: 0,
    ctrlKey: false,
    pointerType: 'mouse',
  })
  const option = await screen.findByRole('option', { name: optionName })
  fireEvent.click(option)
}

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/v1/info')) return jsonResponse(makeInfo())
      if (url.includes('/api/v1/webui')) return jsonResponse(makeWebUi())
      return new Response('not found', { status: 404 })
    }),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SettingsPage', () => {
  it('renders the eight sections and persists local preferences', async () => {
    const view = renderSettings()
    const nav = screen.getByRole('navigation', { name: 'Secciones de ajustes' })

    expect(screen.getByRole('heading', { name: 'Ajustes' })).toBeInTheDocument()
    expect(within(nav).getAllByRole('link')).toHaveLength(8)
    expect(screen.getByText('Local')).toBeInTheDocument()
    expect(screen.getByText('Se guarda en este navegador')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Oscuro'))
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'))

    fireEvent.click(screen.getByText('Cómoda'))
    await waitFor(() =>
      expect(document.documentElement.dataset.density).toBe('comfortable'),
    )

    const motionSwitch = screen.getByRole('switch', {
      name: 'Movimiento reducido',
    })
    expect(motionSwitch).not.toBeChecked()
    fireEvent.click(motionSwitch)
    await waitFor(() =>
      expect(document.documentElement.dataset.reducedMotion).toBe('true'),
    )
    expect(storedPreferences().reduceMotion).toBe('reduce')

    fireEvent.click(motionSwitch)
    await waitFor(() =>
      expect(document.documentElement.dataset.reducedMotion).toBe('false'),
    )
    expect(storedPreferences().reduceMotion).toBe('none')

    fireEvent.click(screen.getByRole('button', { name: 'Seguir sistema' }))
    await waitFor(() =>
      expect(document.documentElement.dataset.reducedMotion).toBe('false'),
    )
    expect(storedPreferences().reduceMotion).toBe('system')

    fireEvent.click(within(nav).getByRole('link', { name: 'Bandeja' }))
    await screen.findByRole('heading', { name: 'Bandeja' })

    const markRead = screen.getByRole('switch', {
      name: 'Marcar como leído al abrir',
    })
    expect(markRead).toBeChecked()
    fireEvent.click(markRead)
    await waitFor(() => expect(storedPreferences().markReadOnOpen).toBe(false))

    await chooseOption('Filas por página', '100')
    await waitFor(() => expect(storedPreferences().pageSize).toBe(100))

    await chooseOption('Zona horaria', 'Pacific/Auckland')
    await waitFor(() =>
      expect(storedPreferences().timeZone).toBe('Pacific/Auckland'),
    )

    expect(storedPreferences()).toMatchObject({
      version: 1,
      theme: 'dark',
      density: 'comfortable',
      reduceMotion: 'system',
      pageSize: 100,
      timeZone: 'Pacific/Auckland',
      markReadOnOpen: false,
    })

    view.unmount()
    renderSettings('/ajustes/bandeja')

    await screen.findByRole('heading', { name: 'Bandeja' })
    expect(
      screen.getByRole('switch', { name: 'Marcar como leído al abrir' }),
    ).not.toBeChecked()
    expect(
      screen.getByRole('combobox', { name: 'Filas por página' }),
    ).toHaveTextContent('100')
    expect(
      screen.getByRole('combobox', { name: 'Zona horaria' }),
    ).toHaveTextContent('Pacific/Auckland')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('renders each of the eight sections and keeps unimplemented ones as placeholders', async () => {
    renderSettings()
    const labels = [
      'Apariencia',
      'Bandeja',
      'Mailpit',
      'Entrega',
      'Checks',
      'Tags',
      'Chaos',
      'Acerca de',
    ]

    for (const label of labels) {
      const nav = screen.getByRole('navigation', {
        name: 'Secciones de ajustes',
      })
      fireEvent.click(within(nav).getByRole('link', { name: label }))
      await screen.findByRole('heading', { name: label })
    }

    const nav = screen.getByRole('navigation', { name: 'Secciones de ajustes' })
    fireEvent.click(within(nav).getByRole('link', { name: 'Checks' }))
    await screen.findByRole('heading', { name: 'Checks' })

    expect(
      screen.getByText('Sección pendiente. Se implementará en un gate posterior.'),
    ).toBeInTheDocument()
  })

  it('switches the interface language between English and Spanish', async () => {
    renderSettings()

    expect(
      screen.getByRole('navigation', { name: 'Secciones de ajustes' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByText('English'))

    const englishNav = await screen.findByRole('navigation', {
      name: 'Settings sections',
    })
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(
      within(englishNav).getByRole('link', { name: 'Appearance' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument()
    expect(screen.getByText('Saved in this browser')).toBeInTheDocument()
    await waitFor(() => expect(storedPreferences().locale).toBe('en'))
    expect(document.documentElement.lang).toBe('en')

    fireEvent.click(within(englishNav).getByRole('link', { name: 'Mailbox' }))
    await screen.findByRole('heading', { name: 'Mailbox' })
    expect(
      screen.getByRole('switch', { name: 'Mark as read when opened' }),
    ).toBeChecked()

    fireEvent.click(within(englishNav).getByRole('link', { name: 'Appearance' }))
    await screen.findByRole('heading', { name: 'Appearance' })
    fireEvent.click(screen.getByText('Español'))

    await screen.findByRole('heading', { name: 'Apariencia' })
    await waitFor(() => expect(storedPreferences().locale).toBe('es'))
    expect(document.documentElement.lang).toBe('es')
    expect(screen.getByText('Se guarda en este navegador')).toBeInTheDocument()
  })
})
