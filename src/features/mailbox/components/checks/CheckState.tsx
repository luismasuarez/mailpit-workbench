import type { ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import { useI18n } from '@/app/i18n-context'
import { StatusBadge } from '@/components/StatusBadge'

export function SkippedCheck({
  reason,
  action,
}: {
  reason: ReactNode
  action?: ReactNode
}) {
  const { t } = useI18n()

  return (
    <div role="status" className="p-4">
      <div className="flex items-center gap-2">
        <StatusBadge tone="neutral" icon="minus">
          SKIP
        </StatusBadge>
        <span className="text-sm font-medium">
          {t('checks.state.notApplicable')}
        </span>
      </div>
      <div className="mt-2 max-w-[62ch] text-xs leading-relaxed text-muted-foreground">
        {reason}
      </div>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}

export function CheckRunning({
  label,
  description,
}: {
  label: string
  description?: string
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-3 p-4 text-sm"
    >
      <LoaderCircle
        className="size-4 shrink-0 animate-spin text-muted-foreground"
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="font-medium">{label}</p>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
    </div>
  )
}
