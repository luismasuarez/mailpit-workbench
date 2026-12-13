import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Check, CircleHelp, Copy, ExternalLink, Inbox, MailOpen, Server, Settings, Tag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from '@/components/ui/sidebar'
import type { ShellStatus } from '@/app/AppShell'
import { useI18n } from '@/app/i18n-context'
import { MAILPIT_UI_URL } from '@/api/urls'
import { projectTagsFromCounts, tagColor, tagLabel, UNASSIGNED } from '@/lib/tags'

export interface AppSidebarProps {
  tags: Record<string, number>
  activeTag: string | null
  onSelectTag: (tag: string | null) => void
  status: ShellStatus
}

export function AppSidebar({ tags, activeTag, onSelectTag, status }: AppSidebarProps) {
  const { locale, t } = useI18n()
  const projectTags = projectTagsFromCounts(tags, locale)
  const [copiedSmtp, setCopiedSmtp] = useState(false)
  const location = useLocation()
  const settingsActive = location.pathname.startsWith('/ajustes')
  const { setOpenMobile } = useSidebar()

  // The mobile sidebar is a drawer: close it whenever the route changes.
  useEffect(() => {
    setOpenMobile(false)
  }, [location.pathname, location.search, setOpenMobile])

  const selectTag = (tag: string | null) => {
    setOpenMobile(false)
    onSelectTag(tag)
  }

  const copySmtpAddress = async () => {
    await navigator.clipboard.writeText(status.smtpAddress)
    setCopiedSmtp(true)
    window.setTimeout(() => setCopiedSmtp(false), 1500)
  }

  return (
    <Sidebar collapsible="icon" className="wb-glass">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Mailpit Workbench">
              <Link to="/">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <MailOpen className="size-4" />
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-medium">Mailpit Workbench</span>
                  <span className="truncate text-xs text-muted-foreground">local mail</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('shell.sidebar.group')}</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                isActive={activeTag === null}
                tooltip={t('shell.sidebar.allTooltip')}
                onClick={() => selectTag(null)}
              >
                <Inbox />
                <span>{t('shell.sidebar.all')}</span>
              </SidebarMenuButton>
              {status.total > 0 ? <SidebarMenuBadge>{status.total}</SidebarMenuBadge> : null}
            </SidebarMenuItem>

            {projectTags.map((tag) => (
              <SidebarMenuItem key={tag}>
                <SidebarMenuButton
                  isActive={activeTag === tag}
                  tooltip={tagLabel(tag)}
                  onClick={() => selectTag(tag)}
                >
                  <Tag style={{ color: tagColor(tag) }} />
                  <span>{tagLabel(tag)}</span>
                </SidebarMenuButton>
                {tags[tag] > 0 ? <SidebarMenuBadge>{tags[tag]}</SidebarMenuBadge> : null}
              </SidebarMenuItem>
            ))}

            <SidebarMenuItem>
              <SidebarMenuButton
                isActive={activeTag === UNASSIGNED}
                tooltip={t('shell.sidebar.unassignedTooltip')}
                onClick={() => selectTag(UNASSIGNED)}
              >
                <CircleHelp />
                <span>{t('shell.sidebar.unassigned')}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              isActive={settingsActive}
              tooltip={t('shell.sidebar.settings')}
            >
              <Link to="/ajustes/apariencia" onClick={() => setOpenMobile(false)}>
                <Settings />
                <span>{t('shell.sidebar.settings')}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <div className="flex flex-col gap-2 rounded-lg border border-sidebar-border p-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          <span className="flex items-center gap-2">
            <span
              className="size-2 rounded-full"
              style={{
                backgroundColor: status.connected
                  ? 'var(--wb-success)'
                  : 'var(--wb-error)',
              }}
            />
            Mailpit {status.version ?? '—'} ·{' '}
            {status.connected
              ? status.live
                ? t('shell.status.live')
                : t('shell.status.polling')
              : t('shell.status.offline')}
          </span>
          <div className="flex items-center gap-1.5">
            <Server className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="font-mono text-[10px] tracking-[0.12em] uppercase">SMTP</span>
            <span
              className="min-w-0 flex-1 truncate font-mono"
              title={t('shell.sidebar.smtpTitle', { address: status.smtpAddress })}
            >
              {status.smtpAddress}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t('shell.sidebar.copySmtp')}
              title={t('shell.sidebar.copySmtp')}
              onClick={() => void copySmtpAddress()}
            >
              {copiedSmtp ? <Check className="wb-icon-swap" /> : <Copy />}
            </Button>
          </div>
          <Button asChild variant="ghost" size="sm" className="justify-start">
            <a href={MAILPIT_UI_URL} target="_blank" rel="noreferrer">
              <ExternalLink className="size-3.5" />
              {t('shell.sidebar.openMailpit')}
            </a>
          </Button>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
