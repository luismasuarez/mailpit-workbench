import { useState } from 'react'
import { Check, CircleHelp, Copy, ExternalLink, Inbox, MailOpen, Server, Tag } from 'lucide-react'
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
} from '@/components/ui/sidebar'
import type { ShellStatus } from '@/app/AppShell'
import { MAILPIT_UI_URL } from '@/lib/mailpit'
import { projectTagsFromCounts, tagColor, tagLabel, UNASSIGNED } from '@/lib/tags'

export interface AppSidebarProps {
  tags: Record<string, number>
  activeTag: string | null
  onSelectTag: (tag: string | null) => void
  status: ShellStatus
}

export function AppSidebar({ tags, activeTag, onSelectTag, status }: AppSidebarProps) {
  const projectTags = projectTagsFromCounts(tags)
  const [copiedSmtp, setCopiedSmtp] = useState(false)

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
              <a href="/">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <MailOpen className="size-4" />
                </span>
                <span className="grid flex-1 text-left leading-tight">
                  <span className="truncate font-medium">Mailpit Workbench</span>
                  <span className="truncate text-xs text-muted-foreground">local mail</span>
                </span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Bandejas</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                isActive={activeTag === null}
                tooltip="Todos los mensajes"
                onClick={() => onSelectTag(null)}
              >
                <Inbox />
                <span>Todos</span>
              </SidebarMenuButton>
              {status.total > 0 ? <SidebarMenuBadge>{status.total}</SidebarMenuBadge> : null}
            </SidebarMenuItem>

            {projectTags.map((tag) => (
              <SidebarMenuItem key={tag}>
                <SidebarMenuButton
                  isActive={activeTag === tag}
                  tooltip={tagLabel(tag)}
                  onClick={() => onSelectTag(tag)}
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
                tooltip="Mensajes sin tag de proyecto"
                onClick={() => onSelectTag(UNASSIGNED)}
              >
                <CircleHelp />
                <span>Sin proyecto</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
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
            {status.connected ? (status.live ? 'live' : 'polling') : 'offline'}
          </span>
          <div className="flex items-center gap-1.5">
            <Server className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="font-mono text-[10px] tracking-[0.12em] uppercase">SMTP</span>
            <span
              className="min-w-0 flex-1 truncate font-mono"
              title={`Envía los correos de prueba a ${status.smtpAddress}`}
            >
              {status.smtpAddress}
            </span>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Copiar dirección SMTP"
              title="Copiar dirección SMTP"
              onClick={() => void copySmtpAddress()}
            >
              {copiedSmtp ? <Check className="animate-in zoom-in-75 duration-100" /> : <Copy />}
            </Button>
          </div>
          <Button asChild variant="ghost" size="sm" className="justify-start">
            <a href={MAILPIT_UI_URL} target="_blank" rel="noreferrer">
              <ExternalLink className="size-3.5" />
              Abrir Mailpit
            </a>
          </Button>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
