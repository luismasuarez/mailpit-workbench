import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppShell, type ShellStatus } from './app/AppShell'
import { InboxPage } from './pages/InboxPage'
import { Toaster } from './components/ui/sonner'
import { getInfo, MAILPIT_SMTP_ADDRESS } from './lib/mailpit'
import { subscribeMailpitEvents } from './lib/mailpitEvents'
import { projectTagsFromCounts, UNASSIGNED } from './lib/tags'

type Theme = 'dark' | 'light'

function readTheme(): Theme {
  const stored = window.localStorage.getItem('wb.theme')
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function App() {
  const [theme, setTheme] = useState<Theme>(readTheme)
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [tags, setTags] = useState<Record<string, number>>({})
  const [status, setStatus] = useState<ShellStatus>({
    connected: false,
    version: null,
    live: false,
    total: 0,
    smtpAddress: MAILPIT_SMTP_ADDRESS,
  })

  const infoTimer = useRef<number | null>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('wb.theme', theme)
  }, [theme])

  const refreshInfo = useCallback(() => {
    if (infoTimer.current !== null) window.clearTimeout(infoTimer.current)
    infoTimer.current = window.setTimeout(() => {
      void getInfo()
        .then((info) => {
          setTags(info.Tags)
          setStatus((current) => ({
            ...current,
            connected: true,
            version: info.Version,
            total: info.Messages,
          }))
        })
        .catch(() => {
          setStatus((current) => ({ ...current, connected: false }))
        })
    }, 400)
  }, [])

  useEffect(() => {
    refreshInfo()
    return () => {
      if (infoTimer.current !== null) window.clearTimeout(infoTimer.current)
    }
  }, [refreshInfo])

  useEffect(
    () =>
      subscribeMailpitEvents({
        onOpen: () => {
          setStatus((current) => ({ ...current, connected: true, live: true }))
        },
        onClose: () => {
          setStatus((current) => ({ ...current, live: false }))
        },
        onEvent: (event) => {
          if (event.Type === 'stats') {
            setStatus((current) => ({
              ...current,
              version: event.Data.Version,
              total: event.Data.Total,
            }))
            return
          }
          if (
            event.Type === 'new' ||
            event.Type === 'update' ||
            event.Type === 'delete' ||
            event.Type === 'prune' ||
            event.Type === 'truncate'
          ) {
            refreshInfo()
          }
        },
      }),
    [refreshInfo],
  )

  const projectTags = useMemo(() => projectTagsFromCounts(tags), [tags])
  const effectiveTag =
    activeTag === UNASSIGNED || !activeTag || tags[activeTag] ? activeTag : null

  return (
    <div className="wb-field">
      <AppShell
        tags={tags}
        activeTag={effectiveTag}
        onSelectTag={setActiveTag}
        theme={theme}
        onToggleTheme={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
        status={status}
      >
        <InboxPage
          tagFilter={effectiveTag}
          projectTags={projectTags}
          smtpAddress={status.smtpAddress}
        />
      </AppShell>
      <Toaster theme={theme} />
    </div>
  )
}

export default App
