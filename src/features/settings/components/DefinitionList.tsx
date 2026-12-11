import type { ReactNode } from 'react'
import { CopyValue } from './CopyValue'

export interface DefinitionItem {
  label: string
  value: ReactNode
  copyValue?: string
  title?: string
}

export interface DefinitionListProps {
  items: DefinitionItem[]
}

export function DefinitionList({ items }: DefinitionListProps) {
  return (
    <dl className="divide-y divide-border-soft">
      {items.map((item) => {
        const title =
          item.title ??
          (typeof item.value === 'string' ? item.value : undefined)

        return (
          <div
            key={item.label}
            className="grid gap-1 py-3 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)] sm:items-center sm:gap-3"
          >
            <dt className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              {item.label}
            </dt>
            <dd className="flex min-w-0 items-center justify-between gap-2 font-mono text-xs tabular-nums">
              <span className="min-w-0 break-all" title={title}>
                {item.value}
              </span>
              {item.copyValue ? (
                <CopyValue value={item.copyValue} label={item.label} />
              ) : null}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
