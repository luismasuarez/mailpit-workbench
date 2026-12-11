import type { CSSProperties, ReactNode } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  MinusCircle,
  XCircle,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'neutral'
export type StatusIcon = 'check' | 'x' | 'minus' | 'help' | 'info' | 'warning'

const ICONS: Record<StatusIcon, LucideIcon> = {
  check: CheckCircle2,
  x: XCircle,
  minus: MinusCircle,
  help: HelpCircle,
  info: Info,
  warning: AlertTriangle,
}

const DEFAULT_ICON: Record<StatusTone, StatusIcon> = {
  success: 'check',
  warning: 'warning',
  error: 'x',
  info: 'info',
  neutral: 'minus',
}

const TONE_STYLES: Record<StatusTone, CSSProperties> = {
  success: {
    color: 'var(--wb-success)',
    backgroundColor: 'color-mix(in srgb, var(--wb-success) 12%, transparent)',
    borderColor: 'color-mix(in srgb, var(--wb-success) 32%, transparent)',
  },
  warning: {
    color: 'var(--wb-warning)',
    backgroundColor: 'color-mix(in srgb, var(--wb-warning) 12%, transparent)',
    borderColor: 'color-mix(in srgb, var(--wb-warning) 32%, transparent)',
  },
  error: {
    color: 'var(--wb-error-text)',
    backgroundColor: 'color-mix(in srgb, var(--wb-error) 12%, transparent)',
    borderColor: 'color-mix(in srgb, var(--wb-error) 32%, transparent)',
  },
  info: {
    color: 'var(--wb-info)',
    backgroundColor: 'color-mix(in srgb, var(--wb-info) 12%, transparent)',
    borderColor: 'color-mix(in srgb, var(--wb-info) 32%, transparent)',
  },
  neutral: {
    color: 'var(--wb-text-muted)',
    backgroundColor: 'var(--wb-surface-raised)',
    borderColor: 'var(--wb-border-soft)',
  },
}

export interface StatusBadgeProps {
  tone: StatusTone
  icon?: StatusIcon
  children: ReactNode
  className?: string
}

export function StatusBadge({
  tone,
  icon,
  children,
  className,
}: StatusBadgeProps) {
  const Icon = ICONS[icon ?? DEFAULT_ICON[tone]]

  return (
    <span
      data-slot="status-badge"
      data-tone={tone}
      style={TONE_STYLES[tone]}
      className={cn(
        'inline-flex h-[26px] shrink-0 items-center gap-1 rounded-full border px-2 font-mono text-[10px] leading-none whitespace-nowrap',
        className,
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {children}
    </span>
  )
}
