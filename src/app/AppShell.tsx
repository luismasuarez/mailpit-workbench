import type { CSSProperties, ReactNode } from 'react'
import { Moon, Sun } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { tagLabel, UNASSIGNED } from '@/lib/tags'
import './shell.css'

export interface ShellStatus {
  connected: boolean
  version: string | null
  live: boolean
  total: number
  smtpAddress: string
}

export interface AppShellProps {
  tags: Record<string, number>
  activeTag: string | null
  onSelectTag: (tag: string | null) => void
  theme: 'dark' | 'light'
  status: ShellStatus
  onToggleTheme: () => void
  children: ReactNode
}

export function AppShell({
  tags,
  activeTag,
  onSelectTag,
  theme,
  status,
  onToggleTheme,
  children,
}: AppShellProps) {
  const activeLabel =
    activeTag === UNASSIGNED
      ? 'Sin proyecto'
      : activeTag
        ? tagLabel(activeTag)
        : 'Todos los mensajes'

  return (
    <TooltipProvider delayDuration={200}>
      <SidebarProvider
        style={
          {
            '--sidebar-width': 'var(--wb-sidebar-width)',
            '--sidebar-width-icon': 'var(--wb-sidebar-collapsed)',
          } as CSSProperties
        }
      >
        <AppSidebar
          tags={tags}
          activeTag={activeTag}
          onSelectTag={onSelectTag}
          status={status}
        />
        <SidebarInset className="wb-main wb-glass">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border/60 px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden md:block">Mailpit</BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>{activeLabel}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
              <span
                className="size-2 rounded-full"
                style={{
                  backgroundColor: status.connected
                    ? 'var(--wb-success)'
                    : 'var(--wb-error)',
                }}
              />
              Mailpit {status.version ?? '—'}
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              onClick={onToggleTheme}
            >
              {theme === 'dark' ? <Sun /> : <Moon />}
            </Button>
          </div>
        </header>

        <div className="wb-main__content">{children}</div>
      </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
