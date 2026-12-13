import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  jsonResponse,
  makeDetail,
  makeHtmlCheck,
  makeLinkCheck,
  makeRspamdCheck,
  makeSpamCheck,
} from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { ChecksTab, type ChecksTabProps } from './ChecksTab'

const capabilityState = vi.hoisted(() => ({
  spamAssassin: false,
  rspamd: false,
}))

vi.mock('@/features/instance/queries', () => ({
  useCapabilities: () => ({
    spamAssassin: capabilityState.spamAssassin,
    rspamd: capabilityState.rspamd,
  }),
}))

beforeEach(() => {
  capabilityState.spamAssassin = false
  capabilityState.rspamd = false
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function installFetchMock(linkCheck = makeLinkCheck(), spamCheck = makeSpamCheck()) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/html-check')) return jsonResponse(makeHtmlCheck())
    if (url.includes('/link-check')) return jsonResponse(linkCheck)
    if (url.endsWith('/sa-check')) return jsonResponse(spamCheck)
    if (url.endsWith('/rspamd-check')) return jsonResponse(makeRspamdCheck())
    return new Response('Not found', { status: 404 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function selectCheckTab(name: string) {
  const tab = screen.getByRole('tab', { name })
  fireEvent.mouseDown(tab, { button: 0, ctrlKey: false })
}

function renderChecks(
  overrides: Partial<ChecksTabProps> = {},
  locale: 'en' | 'es' = 'es',
) {
  const props: ChecksTabProps = {
    messageId: 'msg-1',
    detail: makeDetail(),
    loading: false,
    ...overrides,
  }
  return render(<ChecksTab {...props} />, {
    wrapper: createTestWrapper({ locale }),
  })
}

describe('ChecksTab HTML', () => {
  it('keeps the HTML check as SKIP when the message has no HTML part', () => {
    const fetchMock = installFetchMock()

    renderChecks({ detail: makeDetail({ HTML: '' }) })

    expect(screen.getByText('SKIP')).toBeInTheDocument()
    expect(screen.getByText('No aplica')).toBeInTheDocument()
    expect(
      screen.getByText(/no contiene una parte HTML/i),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('renders the score, the stacked bar and the textual breakdown', async () => {
    installFetchMock()

    renderChecks()

    expect(
      await screen.findByRole('img', {
        name: 'Soportado 50,0 %, parcial 25,0 %, no soportado 25,0 %',
      }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Soportado').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Parcial').length).toBeGreaterThan(0)
    expect(screen.getAllByText('No soportado').length).toBeGreaterThan(0)
    expect(
      screen.getByText(/Total de Mailpit con todas las plataformas/),
    ).toBeInTheDocument()
  })

  it('recalculates the score from the active platforms', async () => {
    installFetchMock()

    renderChecks()

    await screen.findByRole('img', {
      name: 'Soportado 50,0 %, parcial 25,0 %, no soportado 25,0 %',
    })

    fireEvent.click(screen.getByRole('switch', { name: 'Plataforma macOS' }))

    expect(
      screen.getByRole('img', {
        name: 'Soportado 100,0 %, parcial 0,0 %, no soportado 0,0 %',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Calculado con 1 resultado.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('switch', { name: 'Plataforma Windows' }))

    expect(
      screen.getByText('Activa al menos una plataforma para calcular el score.'),
    ).toBeInTheDocument()
  })

  it('expands a warning and shows the results for the active platforms', async () => {
    installFetchMock()

    renderChecks()

    const trigger = await screen.findByRole('button', { name: /CSS color/ })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(trigger)

    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Outlook Windows')).toBeInTheDocument()
    expect(screen.getByText('Apple Mail macOS')).toBeInTheDocument()
    expect(screen.getAllByText('Soportado').length).toBeGreaterThan(0)
    expect(screen.getAllByText('No soportado').length).toBeGreaterThan(0)
  })

  it('shows the error and retries the HTML request', async () => {
    let attempts = 0
    const fetchMock = vi.fn(async () => {
      attempts += 1
      if (attempts === 1) {
        return new Response('No se pudo analizar el HTML', { status: 500 })
      }
      return jsonResponse(makeHtmlCheck())
    })
    vi.stubGlobal('fetch', fetchMock)

    renderChecks()

    expect(
      await screen.findByText('No se pudo calcular el HTML'),
    ).toBeInTheDocument()
    expect(screen.getByText('No se pudo analizar el HTML')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(
      await screen.findByRole('img', {
        name: 'Soportado 50,0 %, parcial 25,0 %, no soportado 25,0 %',
      }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('renders the HTML check in English', async () => {
    installFetchMock()

    renderChecks({}, 'en')

    expect(
      await screen.findByRole('img', {
        name: 'Supported 50.0%, partial 25.0%, not supported 25.0%',
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Links' })).toBeInTheDocument()
    expect(
      screen.getByRole('switch', { name: 'Platform macOS' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Recalculate' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Mailpit total with all platforms · 10 tests · 2 nodes.',
      ),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('switch', { name: 'Platform macOS' }))

    expect(
      screen.getByRole('img', {
        name: 'Supported 100.0%, partial 0.0%, not supported 0.0%',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Calculated with 1 result.'),
    ).toBeInTheDocument()
  })
})

describe('ChecksTab links', () => {
  it('shows SKIP when the message has no content to scan', () => {
    const fetchMock = installFetchMock()
    renderChecks({ detail: makeDetail({ HTML: '', Text: '' }) })

    selectCheckTab('Enlaces')

    expect(
      screen.getByText(/no contiene HTML ni texto con enlaces/i),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not run until the explicit action and resets when follow changes', async () => {
    const fetchMock = installFetchMock()
    renderChecks()

    await screen.findByRole('img', {
      name: 'Soportado 50,0 %, parcial 25,0 %, no soportado 25,0 %',
    })
    selectCheckTab('Enlaces')

    expect(
      screen.getByText('Aún no se han comprobado los enlaces'),
    ).toBeInTheDocument()
    expect(
      fetchMock.mock.calls.some(([input]) => String(input).includes('/link-check')),
    ).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Comprobar enlaces' }))

    expect(
      screen.getByRole('button', { name: 'Comprobar de nuevo' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('PASS')).toBeInTheDocument()
    expect(screen.getByText('INFO')).toBeInTheDocument()
    expect(screen.getByText('FAIL')).toBeInTheDocument()
    expect(screen.getByText('WARNING')).toBeInTheDocument()

    const linkCalls = () =>
      fetchMock.mock.calls.filter(([input]) =>
        String(input).includes('/link-check'),
      )
    expect(linkCalls()).toHaveLength(1)
    expect(String(linkCalls()[0][0])).toContain('follow=false')

    fireEvent.click(screen.getByRole('switch', { name: /Seguir redirecciones/ }))

    expect(
      screen.getByText('Aún no se han comprobado los enlaces'),
    ).toBeInTheDocument()
    expect(linkCalls()).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Comprobar enlaces' }))
    await waitFor(() => expect(linkCalls()).toHaveLength(2))
    expect(String(linkCalls()[1][0])).toContain('follow=true')
  })

  it('shows SKIP when Mailpit returns no links', async () => {
    installFetchMock(makeLinkCheck({ Links: [], Errors: 0 }))
    renderChecks()

    const linksTab = await screen.findByRole('tab', { name: 'Enlaces' })
    fireEvent.mouseDown(linksTab, { button: 0, ctrlKey: false })
    fireEvent.click(screen.getByRole('button', { name: 'Comprobar enlaces' }))

    expect(
      await screen.findByText(/Mailpit no encontró enlaces que comprobar/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/localhost/)).toBeInTheDocument()
  })

  it('renders the link check in English', async () => {
    installFetchMock()

    renderChecks({}, 'en')

    await screen.findByRole('img', {
      name: 'Supported 50.0%, partial 25.0%, not supported 25.0%',
    })
    selectCheckTab('Links')

    expect(
      screen.getByText('Links have not been checked yet'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Follow redirects (301/302)'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Check links' }))

    expect(
      screen.getByRole('button', { name: 'Check again' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('PASS')).toBeInTheDocument()
    expect(screen.getByText('4 links')).toBeInTheDocument()
    expect(screen.getByText('2 errors')).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Code' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Result' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Actions' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Open https://ok.test/' }),
    ).toBeInTheDocument()
  })
})

describe('ChecksTab spam', () => {
  it('hides the Spam sub-tab when no service is configured', async () => {
    installFetchMock()
    renderChecks()

    await screen.findByRole('img', {
      name: 'Soportado 50,0 %, parcial 25,0 %, no soportado 25,0 %',
    })
    expect(screen.queryByRole('tab', { name: 'Spam' })).not.toBeInTheDocument()
  })

  it('uses the available service and renders score, verdict and rules', async () => {
    capabilityState.rspamd = true
    const fetchMock = installFetchMock()
    renderChecks()

    const spamTab = await screen.findByRole('tab', { name: 'Spam' })
    fireEvent.mouseDown(spamTab, { button: 0, ctrlKey: false })

    expect(await screen.findByText('SPAM')).toBeInTheDocument()
    expect(screen.getByText(/Acción recomendada por Rspamd/)).toBeInTheDocument()
    expect(screen.getByText('add header')).toBeInTheDocument()
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).endsWith('/rspamd-check'),
      ),
    ).toBe(true)

    const rules = screen.getAllByRole('row').filter((row) =>
      row.textContent?.includes('RSPAMD_'),
    )
    expect(rules[0]).toHaveTextContent('RSPAMD_SUBJECT')
  })

  it('shows the service Error without turning it into a message FAIL', async () => {
    capabilityState.spamAssassin = true
    installFetchMock(
      makeLinkCheck(),
      makeSpamCheck({ Error: 'Connection refused by SpamAssassin' }),
    )
    renderChecks()

    const spamTab = await screen.findByRole('tab', { name: 'Spam' })
    fireEvent.mouseDown(spamTab, { button: 0, ctrlKey: false })

    expect(await screen.findByText('ERROR')).toBeInTheDocument()
    expect(
      screen.getByText('Connection refused by SpamAssassin'),
    ).toBeInTheDocument()
    expect(screen.getByText(/no un fallo del mensaje/i)).toBeInTheDocument()
    expect(screen.queryByText('SPAM')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  })

  it('renders the spam check in English with localized numbers', async () => {
    capabilityState.rspamd = true
    installFetchMock()
    renderChecks({}, 'en')

    const spamTab = await screen.findByRole('tab', { name: 'Spam' })
    fireEvent.mouseDown(spamTab, { button: 0, ctrlKey: false })

    expect(await screen.findByText('SPAM')).toBeInTheDocument()
    expect(screen.getByText('Spam score')).toBeInTheDocument()
    expect(screen.getByText('threshold 5.0')).toBeInTheDocument()
    expect(screen.getByText('Rules (2)')).toBeInTheDocument()
    expect(
      screen.getByRole('img', {
        name: 'Score 6.5 above a threshold of 5.0',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Action recommended by Rspamd/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('columnheader', { name: 'Points' }),
    ).toBeInTheDocument()
  })
})
