import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon } from './Icon'

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean
  count?: number | string
  children: ReactNode
}

export function Chip({ active, count, children, className, type = 'button', ...rest }: ChipProps) {
  return (
    <button
      type={type}
      className={`ds-chip${className ? ` ${className}` : ''}`}
      data-active={active ? 'true' : undefined}
      aria-pressed={active}
      {...rest}
    >
      {children}
      {count !== undefined ? <span className="ds-chip__count">{count}</span> : null}
    </button>
  )
}

export interface RemovableChipProps {
  children: ReactNode
  onRemove?: () => void
  removeLabel?: string
}

export function RemovableChip({ children, onRemove, removeLabel = 'Quitar filtro' }: RemovableChipProps) {
  return (
    <span className="ds-chip" data-active="true">
      {children}
      {onRemove ? (
        <button type="button" className="ds-chip__x" aria-label={removeLabel} onClick={onRemove}>
          <Icon name="x" size={12} />
        </button>
      ) : null}
    </span>
  )
}

export interface TagProps {
  children: ReactNode
  tone?: 'default' | 'managed'
  color?: string
}

export function Tag({ children, tone = 'default', color }: TagProps) {
  return (
    <span className="ds-tag" data-tone={tone} style={color ? { borderColor: color, color } : undefined}>
      {children}
    </span>
  )
}
