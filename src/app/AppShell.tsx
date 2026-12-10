import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Icon, type IconName } from '../components/ds/Icon'
import { IconButton } from '../components/ds/Button'
import { StatusDot } from '../components/ds/Status'
import { navItems, viewTitle, type ViewName } from './navigation'
import './shell.css'

export interface ShellStatus {
  connected: boolean
  version: string | null
  live: boolean
  /** null means Mailpit does not expose the capability or the config is unknown. */
  webhook: boolean | null
  chaos: boolean | null
  relay: boolean | null
  smtpAddress: string
}

export interface AppShellProps {
  view: ViewName
  projectName: string
  projectSlug: string
  collapsed: boolean
  theme: 'dark' | 'light'
  unread: number
  status: ShellStatus
  onNavigate: (view: ViewName) => void
  onToggleCollapsed: () => void
  onToggleTheme: () => void
  onOpenCommand: () => void
  children: ReactNode
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <p className="wb-nav__group">{label}</p>
      {children}
    </>
  )
}

export function AppShell({
  view,
  projectName,
  projectSlug,
  collapsed,
  theme,
  unread,
  status,
  onNavigate,
  onToggleCollapsed,
  onToggleTheme,
  onOpenCommand,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen])

  const workspace = navItems.filter((item) => item.group === 'workspace')
  const operations = navItems.filter((item) => item.group === 'operations')
  const onOff = (value: boolean) => (value ? 'on' : 'off')
  const capability = (value: boolean | null) => (value === null ? 'n/d' : onOff(value))

  const navigate = (next: ViewName) => {
    setMobileOpen(false)
    onNavigate(next)
  }

  const toggleSidebar = () => {
    if (window.matchMedia('(max-width: 899px)').matches) {
      setMobileOpen((open) => !open)
      return
    }
    onToggleCollapsed()
  }

  const item = (nav: (typeof navItems)[number]) => (
    <button
      key={nav.view}
      type="button"
      className="wb-nav__item"
      aria-current={view === nav.view ? 'page' : undefined}
      data-soon={nav.ready ? undefined : 'true'}
      onClick={() => navigate(nav.view)}
      title={nav.ready ? nav.label : `${nav.label} — ${nav.reason ?? 'No disponible'}`}
    >
      <Icon name={nav.icon} size={16} />
      <span>{nav.label}</span>
      {nav.view === 'inbox' && unread > 0 ? (
        <span className="wb-nav__badge wb-nav__badge--count">{unread}</span>
      ) : null}
      {nav.ready ? null : (
        <span className="wb-nav__badge" aria-label="No disponible">
          <Icon name="lock" size={12} />
        </span>
      )}
    </button>
  )

  return (
    <div
      className="wb-shell"
      data-collapsed={collapsed ? 'true' : 'false'}
      data-mobile-open={mobileOpen ? 'true' : 'false'}
    >
      {mobileOpen ? (
        <button
          type="button"
          className="wb-sidebar-backdrop"
          aria-label="Cerrar navegación"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}

      <aside className="wb-sidebar wb-glass" aria-label="Navegación principal">
        <div className="wb-brand">
          <span className="wb-brand__mark">
            <Icon name="mail-open" size={16} />
          </span>
          <p className="wb-brand__name">Mailpit Workbench</p>
        </div>

        <div
          className="wb-project"
          aria-label={`Proyecto activo: ${projectName}`}
          title="Cambiar de proyecto estará disponible en S3"
        >
          <StatusDot tone="primary" label="" />
          <span className="wb-project__text">
            <span className="wb-project__name">{projectName}</span>
            <span className="wb-project__slug">{projectSlug}</span>
          </span>
          <Icon name="chevrons-up-down" size={15} className="wb-project__chevron" />
        </div>

        <nav className="wb-nav">
          {workspace.length > 0 ? (
            <Group label="Workspace">{workspace.map(item)}</Group>
          ) : null}
          {operations.filter((nav) => nav.view !== 'settings').length > 0 ? (
            <Group label="Operations">
              {operations.filter((nav) => nav.view !== 'settings').map(item)}
            </Group>
          ) : null}
        </nav>

        <div className="wb-sidebar__footer">
          <button
            type="button"
            className="wb-nav__item"
            aria-current={view === 'settings' ? 'page' : undefined}
            onClick={() => navigate('settings')}
          >
            <Icon name="settings" size={16} />
            <span>Settings</span>
          </button>
        </div>
      </aside>

      <div className="wb-main wb-glass">
        <header className="wb-main__header">
          <IconButton
            icon="panel-left"
            label="Alternar barra lateral"
            variant="outline"
            onClick={toggleSidebar}
          />
          <nav className="wb-crumbs" aria-label="Breadcrumb">
            <span className="wb-crumbs__project">{projectName}</span>
            <Icon name="chevron-right" size={14} className="wb-crumbs__sep" />
            <span className="wb-crumbs__current">{viewTitle(view)}</span>
          </nav>
          <span className="wb-header__spacer" />
          <div className="wb-header__actions">
            <span className="wb-status-chip">
              <StatusDot
                tone={status.connected ? 'success' : 'error'}
                halo={status.connected}
                pulse={status.connected && status.live}
                label={status.connected ? 'Conectado a Mailpit' : 'Sin conexión'}
              />
              Mailpit <span className="wb-status-chip__version">{status.version ?? '—'}</span>
            </span>
            <button type="button" className="wb-cmdk" onClick={onOpenCommand}>
              <kbd>⌘K</kbd>
              <span>Buscar o ejecutar</span>
            </button>
            <IconButton
              icon={theme === 'dark' ? 'moon' : 'sun'}
              label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              variant="outline"
              onClick={onToggleTheme}
            />
          </div>
        </header>

        <main className="wb-main__content">{children}</main>

        <footer className="wb-main__footer">
          <span>
            Mailpit {status.version ?? '—'} · live {onOff(status.live)} ·{' '}
            <span
              title={
                status.webhook === null
                  ? 'Mailpit no expone la configuración de webhook en su API'
                  : undefined
              }
            >
              webhook {capability(status.webhook)}
            </span>{' '}
            · chaos {capability(status.chaos)} · relay {capability(status.relay)}
          </span>
          <span className="wb-mono">{status.smtpAddress}</span>
        </footer>
      </div>
    </div>
  )
}

export type { IconName }
