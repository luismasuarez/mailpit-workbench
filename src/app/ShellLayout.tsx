import { useLocation } from 'react-router-dom'
import { MAILPIT_SMTP_ADDRESS } from '@/api/urls'
import { useI18n } from './i18n-context'
import { Toaster } from '@/components/ui/sonner'
import { ChaosBanner } from '@/features/chaos/components/ChaosBanner'
import { useInfo } from '@/features/instance/queries'
import { useActiveTag } from '@/features/mailbox/hooks/useActiveTag'
import { useMailboxParams } from '@/features/mailbox/hooks/useMailboxParams'
import { settingsSectionKey } from '@/features/settings/sections'
import { tagLabel, UNASSIGNED } from '@/lib/tags'
import { AppShell, type BreadcrumbEntry, type ShellStatus } from './AppShell'
import { usePreferences } from './preferences-context'
import { useRealtime } from './realtime'
import { useMailNotifications } from './useBrowserNotifications'
import { useUnreadBadge } from './useUnreadBadge'

export function ShellLayout() {
  const { t } = useI18n()
  const { resolvedTheme, setPreference } = usePreferences()
  const info = useInfo()
  const { tag: activeTag } = useActiveTag()
  const { selectTag } = useMailboxParams()
  const notifyNewMessage = useMailNotifications()
  const { live } = useRealtime({ onNewMessage: notifyNewMessage })
  useUnreadBadge(info.data?.Unread ?? 0)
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
  const sectionKey = settingsSectionKey(section)
  const breadcrumbs: BreadcrumbEntry[] = isSettings
    ? [
        { label: 'Mailpit' },
        { label: t('shell.breadcrumb.settings'), to: '/ajustes/apariencia' },
        ...(sectionKey ? [{ label: t(sectionKey) }] : []),
      ]
    : [
        { label: 'Mailpit' },
        {
          label:
            activeTag === UNASSIGNED
              ? t('shell.breadcrumb.unassigned')
              : activeTag
                ? tagLabel(activeTag)
                : t('shell.breadcrumb.allMessages'),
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
