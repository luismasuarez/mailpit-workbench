import { Settings2 } from 'lucide-react'
import { Navigate, NavLink, useParams } from 'react-router-dom'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { cn } from '@/lib/utils'
import { isSettingsSection, SETTINGS_SECTIONS } from './sections'

export function SettingsPage() {
  const { section } = useParams<{ section: string }>()

  if (!isSettingsSection(section)) {
    return <Navigate to="/ajustes/apariencia" replace />
  }

  return (
    <div className="wb-page wb-page-enter">
      <header className="wb-page__head">
        <div className="wb-page__heading">
          <h1 className="wb-page__title">Ajustes</h1>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        <nav
          aria-label="Secciones de ajustes"
          className="flex shrink-0 gap-1 overflow-x-auto lg:w-56 lg:flex-col lg:overflow-visible"
        >
          {SETTINGS_SECTIONS.map((item) => (
            <NavLink
              key={item.id}
              to={`/ajustes/${item.id}`}
              className={({ isActive }) =>
                cn(
                  'shrink-0 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                  isActive && 'bg-muted font-medium text-foreground',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <section className="min-h-0 flex-1" aria-label="Contenido de ajustes">
          <Empty className="h-full border-0">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Settings2 />
              </EmptyMedia>
              <EmptyTitle>Sección pendiente</EmptyTitle>
              <EmptyDescription>
                Esta sección se implementará en un gate posterior del baseline.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </section>
      </div>
    </div>
  )
}
