import { useI18n } from '@/app/i18n-context'
import { Badge } from '@/components/ui/badge'
import type { MessageKey } from '@/lib/i18n/translate'

export type ProvenanceKind = 'local' | 'mailpit-readonly' | 'mailpit-live'

const LABELS: Record<ProvenanceKind, MessageKey> = {
  local: 'settings.provenance.local',
  'mailpit-readonly': 'settings.provenance.readonly',
  'mailpit-live': 'settings.provenance.live',
}

export function ProvenanceChip({ kind = 'local' }: { kind?: ProvenanceKind }) {
  const { t } = useI18n()

  return (
    <Badge variant="outline" className="font-mono text-[10px] font-normal">
      {t(LABELS[kind])}
    </Badge>
  )
}
