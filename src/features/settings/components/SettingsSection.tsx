import { useId, type ReactNode } from 'react'
import { useI18n } from '@/app/i18n-context'
import { ProvenanceChip, type ProvenanceKind } from './ProvenanceChip'

export interface SettingsSectionProps {
  title: string
  description?: string
  local?: boolean
  provenance?: ProvenanceKind
  children: ReactNode
}

export function SettingsSection({
  title,
  description,
  local = false,
  provenance,
  children,
}: SettingsSectionProps) {
  const { t } = useI18n()
  const headingId = useId()
  const chipKind = provenance ?? (local ? 'local' : null)

  return (
    <section
      aria-labelledby={headingId}
      className="border-b border-border-soft pb-8 last:border-0"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-base font-semibold text-foreground">
            {title}
          </h2>
          {description ? (
            <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {chipKind ? <ProvenanceChip kind={chipKind} /> : null}
      </header>

      {local ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {t('settings.localNote')}
        </p>
      ) : null}

      <div className="mt-2">{children}</div>
    </section>
  )
}
