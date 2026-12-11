import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MAILPIT_SMTP_ADDRESS } from '@/api/urls'
import { Toaster } from '@/components/ui/sonner'
import { useInfo } from '@/features/instance/queries'
import { useActiveTag } from '@/features/mailbox/hooks/useActiveTag'
import { useMailboxParams } from '@/features/mailbox/hooks/useMailboxParams'
import { settingsSectionLabel } from '@/features/settings/sections'
import { tagLabel, UNASSIGNED } from '@/lib/tags'
import { AppShell, type BreadcrumbEntry, type ShellStatus } from './AppShell'
import { useRealtime } from './realtime'

type Theme = 'dark' | 'light'

function readTheme(): Theme {
  const stored = window.localStorage.getItem('wb.theme')
  if (stored === 'light' || stored === 'dark') return stored
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function ShellLayout() {
  const [theme, setTheme] = useState<Theme>(readTheme)
  const info = useInfo()
  const { tag: activeTag } = useActiveTag()
  const { selectTag } = useMailboxParams()
  const { live } = useRealtime()
  const location = useLocation()

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    window.localStorage.setItem('wb.theme', theme)
  }, [theme])

  const tags = info.data?.Tags ?? {}
  const status: ShellStatus = {
    connected: info.isSuccess || live,
    version: info.data?.Version ?? null,
    live,
    total: info.data?.Messages ?? 0,
    smtpAddress: MAILPIT_SMTP_ADDRESS,
  }

  const isSettings = location.pathname.startsWith('/ajustes')
  const section = isSettings ? location.pathname.split('/')[2] : null
  const sectionLabel = settingsSectionLabel(section)
  const breadcrumbs: BreadcrumbEntry[] = isSettings
    ? [
        { label: 'Mailpit' },
        { label: 'Ajustes', to: '/ajustes/apariencia' },
        ...(sectionLabel ? [{ label: sectionLabel }] : []),
      ]
    : [
        { label: 'Mailpit' },
        {
          label:
            activeTag === UNASSIGNED
              ? 'Sin proyecto'
              : activeTag
                ? tagLabel(activeTag)
                : 'Todos los mensajes',
        },
      ]

  return (
    <div className="wb-field">
      <AppShell
        tags={tags}
        activeTag={activeTag}
        onSelectTag={selectTag}
        theme={theme}
        onToggleTheme={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}
        status={status}
        breadcrumbs={breadcrumbs}
      />
      <Toaster theme={theme} />
    </div>
  )
}
