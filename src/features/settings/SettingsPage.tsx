import { Navigate, NavLink, useParams } from 'react-router-dom'
import { useInfo } from '@/features/instance/queries'
import { cn } from '@/lib/utils'
import { SettingsSection } from './components/SettingsSection'
import { AboutSection } from './sections/AboutSection'
import { AppearanceSection } from './sections/AppearanceSection'
import { ChaosSection } from './sections/ChaosSection'
import { DeliverySection } from './sections/DeliverySection'
import { MailboxSection } from './sections/MailboxSection'
import { MailpitSection } from './sections/MailpitSection'
import { TagsSection } from './sections/TagsSection'
import {
  isSettingsSection,
  SETTINGS_SECTIONS,
  settingsSectionLabel,
} from './sections'

function PlaceholderSection({ label }: { label: string }) {
  return (
    <SettingsSection title={label}>
      <p className="py-4 text-sm text-muted-foreground">
        Sección pendiente. Se implementará en un gate posterior.
      </p>
    </SettingsSection>
  )
}

export function SettingsPage() {
  const { section } = useParams<{ section: string }>()
  const info = useInfo()

  if (!isSettingsSection(section)) {
    return <Navigate to="/ajustes/apariencia" replace />
  }

  const version = info.data?.Version ?? '—'
  const connection = info.isSuccess
    ? 'Conectado'
    : info.isError
      ? 'Sin conexión'
      : 'Conectando…'

  return (
    <div className="wb-page wb-page-enter">
      <header className="wb-page__head">
        <div className="wb-page__heading">
          <h1 className="wb-page__title">Ajustes</h1>
          <p className="wb-page__meta" aria-live="polite">
            Mailpit {version} · {connection}
          </p>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-8">
        <nav
          aria-label="Secciones de ajustes"
          className="flex shrink-0 gap-1 overflow-x-auto pb-1 lg:w-[220px] lg:flex-col lg:overflow-visible lg:pb-0"
        >
          {SETTINGS_SECTIONS.map((item) => (
            <NavLink
              key={item.id}
              to={`/ajustes/${item.id}`}
              className={({ isActive }) =>
                cn(
                  'relative flex h-9 shrink-0 items-center rounded-md px-3 text-[13px] whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  isActive
                    ? 'bg-accent font-medium text-foreground'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 bottom-2 left-0 w-0.5 rounded-full bg-primary"
                    />
                  ) : null}
                  {item.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <div
            key={section}
            className="w-full max-w-[760px] pb-8 animate-in fade-in-0 duration-[var(--wb-motion-overlay)]"
          >
            {section === 'apariencia' ? (
              <AppearanceSection />
            ) : section === 'bandeja' ? (
              <MailboxSection />
            ) : section === 'mailpit' ? (
              <MailpitSection />
            ) : section === 'entrega' ? (
              <DeliverySection />
            ) : section === 'tags' ? (
              <TagsSection />
            ) : section === 'chaos' ? (
              <ChaosSection />
            ) : section === 'acerca-de' ? (
              <AboutSection />
            ) : (
              <PlaceholderSection
                label={settingsSectionLabel(section) ?? 'Ajustes'}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
