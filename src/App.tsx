import { useEffect, useMemo, useState } from 'react'
import { AppShell, type ShellStatus } from './app/AppShell'
import type { ViewName } from './app/navigation'
import { CommandPalette } from './components/CommandPalette'
import { InboxPage } from './pages/InboxPage'
import { SettingsPage } from './pages/SettingsPage'
import { UnavailablePage } from './pages/UnavailablePage'
import { getInfo, MAILPIT_UI_URL } from './lib/mailpit'
import './styles/base.css'
import './styles/ds.css'

type Theme = 'dark' | 'light'

const PROJECT = { name: 'Mi Proyecto', slug: 'mi-proyecto' }

function readView(): ViewName {
  const hash = window.location.hash.replace(/^#\/?/, '')
  const known: ViewName[] = [
    'inbox',
    'templates',
    'fixtures',
    'scenarios',
    'runs',
    'chaos',
    'release',
    'settings',
  ]
  return (known as string[]).includes(hash) ? (hash as ViewName) : 'inbox'
}

function readTheme(): Theme {
  const stored = window.localStorage.getItem('wb.theme')
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function App() {
  const [view, setView] = useState<ViewName>(readView)
  const [theme, setTheme] = useState<Theme>(readTheme)
  const [collapsed, setCollapsed] = useState(false)
  const [unread, setUnread] = useState(0)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [status, setStatus] = useState<ShellStatus>({
    connected: false,
    version: null,
    live: false,
    webhook: false,
    chaos: false,
    relay: false,
    smtpAddress: '127.0.0.1:1025',
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('wb.theme', theme)
  }, [theme])

  useEffect(() => {
    const onHash = () => setView(readView())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    let cancelled = false
    getInfo()
      .then((info) => {
        if (cancelled) return
        setStatus((current) => ({
          ...current,
          connected: true,
          version: info.Version,
        }))
        setUnread(info.Unread)
      })
      .catch(() => {
        if (!cancelled) setStatus((current) => ({ ...current, connected: false }))
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
      if (event.key === 'Escape') setPaletteOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const navigate = (next: ViewName) => {
    setView(next)
    window.location.hash = `#/${next}`
  }

  const body = useMemo(() => {
    if (view === 'inbox') {
      return <InboxPage projectName={PROJECT.name} onUnreadChange={setUnread} />
    }
    if (view === 'settings') {
      return (
        <SettingsPage
          status={status}
          mailpitUiUrl={MAILPIT_UI_URL}
          theme={theme}
          onThemeChange={setTheme}
          projectName={PROJECT.name}
          projectSlug={PROJECT.slug}
        />
      )
    }
    return <UnavailablePage view={view} />
  }, [view, status])

  return (
    <div className="wb-field">
      <AppShell
        view={view}
        projectName={PROJECT.name}
        projectSlug={PROJECT.slug}
        collapsed={collapsed}
        theme={theme}
        unread={unread}
        status={status}
        onNavigate={navigate}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
        onToggleTheme={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
        onOpenCommand={() => setPaletteOpen(true)}
      >
        {body}
      </AppShell>
      {paletteOpen ? (
        <CommandPalette
          current={view}
          onClose={() => setPaletteOpen(false)}
          onSelect={(next) => {
            navigate(next)
            setPaletteOpen(false)
          }}
        />
      ) : null}
    </div>
  )
}

export default App
