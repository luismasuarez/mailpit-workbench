import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { Moon, Sun } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'
import { useI18n } from './i18n-context'
import { AppSidebar } from '@/components/app-sidebar'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import './shell.css'

export interface ShellStatus {
  connected: boolean
  version: string | null
  live: boolean
  total: number
  smtpAddress: string
}

export interface BreadcrumbEntry {
  label: string
  to?: string
}

export interface AppShellProps {
  tags: Record<string, number>
  activeTag: string | null
  onSelectTag: (tag: string | null) => void
  theme: 'dark' | 'light'
  status: ShellStatus
  onToggleTheme: () => void
  breadcrumbs: BreadcrumbEntry[]
  banner?: ReactNode
}

export function AppShell({
  tags,
  activeTag,
  onSelectTag,
  theme,
  status,
  onToggleTheme,
  breadcrumbs,
  banner,
}: AppShellProps) {
  const { t } = useI18n()

  return (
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
              {breadcrumbs.map((entry, index) => {
                const isLast = index === breadcrumbs.length - 1
                return (
                  <Fragment key={`${entry.label}-${index}`}>
                    {index > 0 ? (
                      <BreadcrumbSeparator className="hidden md:block" />
                    ) : null}
                    <BreadcrumbItem className={index === 0 ? 'hidden md:block' : undefined}>
                      {isLast ? (
                        <BreadcrumbPage>{entry.label}</BreadcrumbPage>
                      ) : entry.to ? (
                        <BreadcrumbLink asChild>
                          <Link to={entry.to}>{entry.label}</Link>
                        </BreadcrumbLink>
                      ) : (
                        <span>{entry.label}</span>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                )
              })}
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
              aria-label={
                theme === 'dark'
                  ? t('shell.theme.toLight')
                  : t('shell.theme.toDark')
              }
              onClick={onToggleTheme}
            >
              {theme === 'dark' ? <Sun /> : <Moon />}
            </Button>
          </div>
        </header>

        {banner}

        <div className="wb-main__content">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
