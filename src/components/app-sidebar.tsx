import { CircleHelp, ExternalLink, Inbox, MailOpen, Tag } from 'lucide-react'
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
          <span className="font-mono">{status.smtpAddress}</span>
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
