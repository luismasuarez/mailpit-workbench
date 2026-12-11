import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'

export interface SettingRowProps {
  id?: string
  label: string
  description?: string
  children: ReactNode
}

export function SettingRow({ id, label, description, children }: SettingRowProps) {
  const descriptionId = id && description ? `${id}-description` : undefined

  return (
    <div className="flex flex-col gap-3 border-b border-border-soft py-4 last:border-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="min-w-0">
        {id ? (
          <Label htmlFor={id}>{label}</Label>
        ) : (
          <p className="text-sm font-medium">{label}</p>
        )}
        {description ? (
          <p
            id={descriptionId}
            className="mt-1 max-w-[58ch] text-xs leading-relaxed text-muted-foreground"
          >
            {description}
          </p>
        ) : null}
      </div>

      <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
        {children}
      </div>
    </div>
  )
}
