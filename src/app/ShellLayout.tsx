import { useLocation } from 'react-router-dom'
import { MAILPIT_SMTP_ADDRESS } from '@/api/urls'
import { Toaster } from '@/components/ui/sonner'
import { ChaosBanner } from '@/features/chaos/components/ChaosBanner'
import { useInfo } from '@/features/instance/queries'
import { useActiveTag } from '@/features/mailbox/hooks/useActiveTag'
import { useMailboxParams } from '@/features/mailbox/hooks/useMailboxParams'
import { settingsSectionLabel } from '@/features/settings/sections'
import { tagLabel, UNASSIGNED } from '@/lib/tags'
import { AppShell, type BreadcrumbEntry, type ShellStatus } from './AppShell'
import { usePreferences } from './preferences-context'
import { useRealtime } from './realtime'

export function ShellLayout() {
  const { resolvedTheme, setPreference } = usePreferences()
  const info = useInfo()
  const { tag: activeTag } = useActiveTag()
  const { selectTag } = useMailboxParams()
  const { live } = useRealtime()
  const location = useLocation()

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
        theme={resolvedTheme}
        onToggleTheme={() =>
          setPreference('theme', resolvedTheme === 'dark' ? 'light' : 'dark')
        }
        status={status}
        breadcrumbs={breadcrumbs}
        banner={<ChaosBanner />}
      />
      <Toaster theme={resolvedTheme} />
    </div>
  )
}
