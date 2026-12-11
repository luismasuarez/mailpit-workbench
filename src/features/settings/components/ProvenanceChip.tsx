import { Badge } from '@/components/ui/badge'

export type ProvenanceKind = 'local' | 'mailpit-readonly' | 'mailpit-live'

const LABELS: Record<ProvenanceKind, string> = {
  local: 'Local',
  'mailpit-readonly': 'Mailpit · solo lectura',
  'mailpit-live': 'Mailpit · en vivo',
}

export function ProvenanceChip({ kind = 'local' }: { kind?: ProvenanceKind }) {
  return (
    <Badge variant="outline" className="font-mono text-[10px] font-normal">
      {LABELS[kind]}
    </Badge>
  )
}
