import { fireEvent, render, screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { formatDuration, formatSize } from '@/lib/format'
import { createTestWrapper } from '@/test/render'
import { makeInfo, makeWebUi } from '@/test/fixtures'
import { SettingsPage } from './SettingsPage'

interface QueryMock {
  data: unknown
  isError: boolean
  isSuccess: boolean
  isPending: boolean
  isFetching: boolean
  dataUpdatedAt: number
}

const queryState = {
  info: null as QueryMock | null,
  webui: null as QueryMock | null,
}

vi.mock('@/features/instance/queries', () => ({
  useInfo: () => queryState.info,
  useWebUi: () => queryState.webui,
}))

function makeQuery<T>(
  data: T | undefined,
  overrides: Partial<QueryMock> = {},
): QueryMock {
  return {
    data,
    isError: false,
    isSuccess: data !== undefined,
    isPending: data === undefined,
    isFetching: false,
    dataUpdatedAt: Date.now(),
    ...overrides,
  }
}

function setQueries(info: QueryMock, webui: QueryMock) {
  queryState.info = info
  queryState.webui = webui
}

function renderSettings(route: string, locale: 'en' | 'es' = 'es') {
  return render(
    <Routes>
      <Route path="/ajustes/:section" element={<SettingsPage />} />
    </Routes>,
    { wrapper: createTestWrapper({ route, locale }) },
  )
}

beforeEach(() => {
  setQueries(makeQuery(makeInfo()), makeQuery(makeWebUi()))
})

describe('MailpitSection', () => {
  it('shows connection, runtime and capabilities from the instance', () => {
    const info = makeInfo({
      Version: 'v1.34.1',
      LatestVersion: 'v1.35.0',
      Database: '/data/mailpit.db',
      DatabaseSize: 2048,
      Messages: 12,
      Unread: 3,
      Tags: { 'wb.project.alfa': 2, 'wb.env.dev': 1 },
      RuntimeStats: {
        Uptime: 90061,
        Memory: 2048,
        MessagesDeleted: 7,
        SMTPAccepted: 12,
        SMTPAcceptedSize: 4096,
        SMTPRejected: 2,
        SMTPIgnored: 1,
      },
    })
    const webui = makeWebUi({
      Label: 'Dev Mailpit',
      SpamAssassin: false,
      Rspamd: true,
      ChaosEnabled: false,
      DuplicatesIgnored: true,
      HideDeleteAllButton: true,
      MessageRelay: {
        Enabled: true,
        SMTPServer: 'smtp.local:25',
        ReturnPath: 'bounce@test.local',
        AllowedRecipients: '',
        BlockedRecipients: '',
        OverrideFrom: '',
        PreserveMessageIDs: false,
      },
    })
    setQueries(makeQuery(info), makeQuery(webui))

    renderSettings('/ajustes/mailpit')

    expect(screen.getByText('Mailpit · solo lectura')).toBeInTheDocument()
    expect(
      screen.getByText(/Mailpit v1\.34\.1 · Conectado/),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Actualización disponible: Mailpit v1.35.0.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Dev Mailpit')).toBeInTheDocument()
    expect(screen.getByText('/data/mailpit.db')).toBeInTheDocument()
    expect(screen.getByText('Tiempo activo')).toBeInTheDocument()
    expect(screen.getByText(formatDuration(info.RuntimeStats.Uptime))).toBeInTheDocument()
    expect(screen.getAllByText(formatSize(2048)).length).toBeGreaterThan(0)
    expect(screen.getByText('SMTP aceptados')).toBeInTheDocument()
    expect(screen.getByText('12 · 4.0 KB')).toBeInTheDocument()

    expect(
      within(screen.getByRole('group', { name: 'Relay' })).getByText(
        'Disponible',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'SpamAssassin' })).getByText(
        'No disponible',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Rspamd' })).getByText(
        'Disponible',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Chaos' })).getByText(
        'No disponible',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Ocultar eliminar todo' })).getByText(
        'Disponible',
      ),
    ).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Actualizar' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Abrir Mailpit/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Documentación/ }),
    ).toBeInTheDocument()
  })

  it('maps disabled capabilities to their reason', () => {
    setQueries(
      makeQuery(makeInfo()),
      makeQuery(
        makeWebUi({
          SpamAssassin: false,
          Rspamd: false,
          ChaosEnabled: false,
          DuplicatesIgnored: false,
          HideDeleteAllButton: true,
          MessageRelay: {
            Enabled: false,
            SMTPServer: '',
            ReturnPath: '',
            AllowedRecipients: '',
            BlockedRecipients: '',
            OverrideFrom: '',
            PreserveMessageIDs: false,
          },
        }),
      ),
    )

    renderSettings('/ajustes/mailpit')

    const relay = screen.getByRole('group', { name: 'Relay' })
    expect(within(relay).getByText('No configurado')).toBeInTheDocument()
    expect(within(relay).getByText(/Release no estará disponible/)).toBeInTheDocument()

    const spam = screen.getByRole('group', { name: 'SpamAssassin' })
    expect(within(spam).getByText('No disponible')).toBeInTheDocument()
    expect(within(spam).getByText(/Checks › Spam/)).toBeInTheDocument()

    expect(
      within(screen.getByRole('group', { name: 'Rspamd' })).getByText(
        'No disponible',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Chaos' })).getByText(
        'No disponible',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Duplicados ignorados' })).getByText(
        'No configurado',
      ),
    ).toBeInTheDocument()

    const hide = screen.getByRole('group', { name: 'Ocultar eliminar todo' })
    expect(within(hide).getByText('Disponible')).toBeInTheDocument()
    expect(within(hide).getByText(/está oculta/)).toBeInTheDocument()
  })

  it('renders ErrorState when /info fails without data', () => {
    setQueries(
      makeQuery(undefined, {
        isError: true,
        isSuccess: false,
        isPending: false,
      }),
      makeQuery(makeWebUi()),
    )

    renderSettings('/ajustes/mailpit')

    expect(screen.getByText('No se pudo cargar Mailpit')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
    expect(screen.getByText(/Sin conexión/)).toBeInTheDocument()
  })

  it('keeps the table and shows the stale banner when /info fails with previous data', async () => {
    setQueries(
      makeQuery(makeInfo({ Version: 'v1.34.1', Messages: 5 }), {
        isError: true,
        isSuccess: false,
        isPending: false,
        dataUpdatedAt: Date.now() - 120_000,
      }),
      makeQuery(makeWebUi()),
    )

    renderSettings('/ajustes/mailpit')

    expect(await screen.findByText(/Datos de hace 2 min/)).toBeInTheDocument()
    expect(screen.getAllByText('v1.34.1').length).toBeGreaterThan(0)
    expect(screen.getByText('Conexión')).toBeInTheDocument()
    expect(screen.getAllByText(/Sin conexión/).length).toBeGreaterThan(0)
  })

  it('marks capabilities as unknown when /webui fails', () => {
    setQueries(
      makeQuery(makeInfo()),
      makeQuery(undefined, {
        isError: true,
        isSuccess: false,
        isPending: false,
      }),
    )

    renderSettings('/ajustes/mailpit')

    expect(screen.getAllByText('Desconocido')).toHaveLength(6)
    expect(screen.queryByText('No disponible')).not.toBeInTheDocument()
    expect(
      screen.getAllByText('No se pudo leer la configuración de Mailpit.'),
    ).toHaveLength(6)
  })

  it('shows the relay callout and what is not published in Entrega', () => {
    setQueries(
      makeQuery(makeInfo()),
      makeQuery(
        makeWebUi({
          MessageRelay: {
            Enabled: false,
            SMTPServer: '',
            ReturnPath: '',
            AllowedRecipients: '',
            BlockedRecipients: '',
            OverrideFrom: '',
            PreserveMessageIDs: false,
          },
        }),
      ),
    )

    renderSettings('/ajustes/entrega')

    expect(screen.getByText('Mailpit · solo lectura')).toBeInTheDocument()
    expect(screen.getByText('Relay no configurado')).toBeInTheDocument()
    expect(
      screen.getByText(/Se configura al arrancar Mailpit/),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Release no estará disponible/),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Binario' })).toBeInTheDocument()
    expect(
      screen.getByText('mailpit --smtp-relay-config ./relay.yaml'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Copiar comando' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Qué no se publica' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Autenticación SMTP')).toBeInTheDocument()
    expect(screen.getByText('STARTTLS / TLS')).toBeInTheDocument()
    expect(screen.getByText('Subject prefix')).toBeInTheDocument()
    expect(screen.getByText('Auto-relay')).toBeInTheDocument()
    expect(screen.getAllByText('—')).toHaveLength(5)

    const docs = screen.getByRole('link', { name: /Documentación de Mailpit/ })
    expect(docs).toHaveAttribute('href', 'https://mailpit.axllent.org/docs/')
    expect(docs).toHaveAttribute('target', '_blank')
    expect(docs).toHaveAttribute('rel', 'noreferrer')
  })

  it('shows effective relay definitions when relay is configured', () => {
    setQueries(
      makeQuery(makeInfo()),
      makeQuery(
        makeWebUi({
          MessageRelay: {
            Enabled: true,
            SMTPServer: 'smtp.local:25',
            ReturnPath: 'bounce@test.local',
            AllowedRecipients: '*@test.local',
            BlockedRecipients: 'blocked@test.local',
            OverrideFrom: 'override@test.local',
            PreserveMessageIDs: true,
          },
        }),
      ),
    )

    renderSettings('/ajustes/entrega')

    expect(screen.queryByText('Relay no configurado')).not.toBeInTheDocument()
    expect(screen.getByText('smtp.local:25')).toBeInTheDocument()
    expect(screen.getByText('bounce@test.local')).toBeInTheDocument()
    expect(screen.getByText('*@test.local')).toBeInTheDocument()
    expect(screen.getByText('blocked@test.local')).toBeInTheDocument()
    expect(screen.getByText('override@test.local')).toBeInTheDocument()
    expect(screen.getByText('Sí')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^Copiar / })).toHaveLength(6)
  })

  it('shows app and Mailpit versions, links and licenses in Acerca de', async () => {
    setQueries(makeQuery(makeInfo({ Version: 'v1.34.1' })), makeQuery(makeWebUi()))

    renderSettings('/ajustes/acerca-de')

    expect(screen.getByText('Mailpit Workbench')).toBeInTheDocument()
    expect(screen.getByText(`v${__APP_VERSION__}`)).toBeInTheDocument()
    expect(
      screen.getByText(
        'Proyecto comunitario no oficial. No está afiliado ni respaldado por Mailpit.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Mailpit v1.34.1')).toBeInTheDocument()

    const docs = screen.getByRole('link', { name: /Documentación/ })
    const github = screen.getByRole('link', { name: /GitHub/ })
    const openapi = screen.getByRole('link', { name: /OpenAPI/ })
    expect(docs).toHaveAttribute('href', 'https://mailpit.axllent.org/docs/')
    expect(github).toHaveAttribute('href', 'https://github.com/axllent/mailpit')
    expect(openapi).toHaveAttribute('href', '/api/v1/openapi.json')
    expect(docs).toHaveAttribute('rel', 'noreferrer')

    fireEvent.click(screen.getByRole('button', { name: 'Licencias' }))
    expect(await screen.findByText('Mailpit · MIT')).toBeInTheDocument()
    expect(
      screen.getByText('Mailpit Workbench · uso interno'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Dependencias · ver package.json'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('link', { name: 'Ver estado de runtime' }),
    ).toHaveAttribute('href', '/ajustes/mailpit')
  })

  it('does not render write inputs or buttons in the read-only sections', () => {
    for (const route of [
      '/ajustes/mailpit',
      '/ajustes/entrega',
      '/ajustes/acerca-de',
    ]) {
      const view = renderSettings(route)
      expect(
        view.container.querySelectorAll(
          'input, textarea, select, [role=switch]',
        ),
      ).toHaveLength(0)
      expect(
        screen.queryByRole('button', {
          name: /Guardar|Eliminar|Enviar|Crear|Desactivar|Activar/,
        }),
      ).toBeNull()
      view.unmount()
    }
  })
})

describe('Mailpit, Delivery and About in English', () => {
  it('renders the Mailpit section in English', () => {
    const info = makeInfo({
      Version: 'v1.34.1',
      LatestVersion: 'v1.35.0',
      Messages: 12,
      Unread: 3,
      Tags: { 'wb.project.alfa': 2 },
    })
    setQueries(
      makeQuery(info),
      makeQuery(
        makeWebUi({
          Label: 'Dev Mailpit',
          SpamAssassin: false,
          Rspamd: true,
          ChaosEnabled: false,
          DuplicatesIgnored: true,
          HideDeleteAllButton: true,
          MessageRelay: {
            Enabled: true,
            SMTPServer: 'smtp.local:25',
            ReturnPath: '',
            AllowedRecipients: '',
            BlockedRecipients: '',
            OverrideFrom: '',
            PreserveMessageIDs: false,
          },
        }),
      ),
    )

    renderSettings('/ajustes/mailpit', 'en')

    expect(
      screen.getByRole('heading', { name: 'Mailpit' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Status, runtime and capabilities of the configured instance.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Update available: Mailpit v1.35.0.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Open Mailpit/ }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Documentation/ }),
    ).toBeInTheDocument()
    expect(screen.getByText('Connection')).toBeInTheDocument()
    expect(screen.getByText('Uptime')).toBeInTheDocument()
    expect(screen.getByText('Capabilities')).toBeInTheDocument()
    expect(screen.getByText('Ignored duplicates')).toBeInTheDocument()

    const relay = screen.getByRole('group', { name: 'Relay' })
    expect(within(relay).getByText('Available')).toBeInTheDocument()
    expect(
      within(relay).getByText('Relay configured in Mailpit.'),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'SpamAssassin' })).getByText(
        'Unavailable',
      ),
    ).toBeInTheDocument()
  })

  it('renders the Delivery relay callout in English', () => {
    setQueries(
      makeQuery(makeInfo()),
      makeQuery(
        makeWebUi({
          MessageRelay: {
            Enabled: false,
            SMTPServer: '',
            ReturnPath: '',
            AllowedRecipients: '',
            BlockedRecipients: '',
            OverrideFrom: '',
            PreserveMessageIDs: false,
          },
        }),
      ),
    )

    renderSettings('/ajustes/entrega', 'en')

    expect(screen.getByText('Relay not configured')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Configured when Mailpit starts. Release will not be available on this instance.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Binary' })).toBeInTheDocument()
    expect(
      screen.getByText('mailpit --smtp-relay-config ./relay.yaml'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Copy command' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'What is not published' }),
    ).toBeInTheDocument()
  })

  it('renders the Delivery values in English', () => {
    setQueries(
      makeQuery(makeInfo()),
      makeQuery(
        makeWebUi({
          MessageRelay: {
            Enabled: true,
            SMTPServer: 'smtp.local:25',
            ReturnPath: 'bounce@test.local',
            AllowedRecipients: '',
            BlockedRecipients: '',
            OverrideFrom: '',
            PreserveMessageIDs: false,
          },
        }),
      ),
    )

    renderSettings('/ajustes/entrega', 'en')

    expect(
      screen.getByText('Effective relay configuration and instance limits.'),
    ).toBeInTheDocument()
    expect(screen.getByText('SMTP server')).toBeInTheDocument()
    expect(screen.getByText('No')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Copy SMTP server' }),
    ).toBeInTheDocument()
    expect(screen.getByText('SMTP authentication')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Mailpit documentation/ }),
    ).toBeInTheDocument()
  })

  it('renders About in English', async () => {
    setQueries(
      makeQuery(makeInfo({ Version: 'v1.34.1' })),
      makeQuery(makeWebUi()),
    )

    renderSettings('/ajustes/acerca-de', 'en')

    expect(
      screen.getByText(
        'Versions and licenses of the pieces that make up the workbench.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Unofficial community project. Not affiliated with or endorsed by Mailpit.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /Documentation/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /GitHub/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /OpenAPI/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Licenses' }))
    expect(
      await screen.findByText('Mailpit Workbench · internal use'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Dependencies · see package.json'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'View runtime status' }),
    ).toHaveAttribute('href', '/ajustes/mailpit')
  })
})
