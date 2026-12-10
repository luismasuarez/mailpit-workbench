import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

export type CheckState = 'pass' | 'fail' | 'skip' | 'error' | 'running' | 'chaos' | 'queued'

const stateIcon: Record<CheckState, IconName> = {
  pass: 'check',
  fail: 'x',
  skip: 'minus-circle',
  error: 'alert-triangle',
  running: 'play',
  chaos: 'zap',
  queued: 'clock',
}

const stateLabel: Record<CheckState, string> = {
  pass: 'PASS',
  fail: 'FAIL',
  skip: 'SKIP',
  error: 'ERROR',
  running: 'RUNNING',
  chaos: 'CHAOS',
  queued: 'QUEUED',
}

export function StatusBadge({ state, children }: { state: CheckState; children?: ReactNode }) {
  return (
    <span className="ds-status" data-state={state}>
      <Icon name={stateIcon[state]} size={12} strokeWidth={2} />
      {children ?? stateLabel[state]}
    </span>
  )
}

export function StatusDot({
  tone,
  halo,
  pulse,
  label,
}: {
  tone: 'success' | 'warning' | 'error' | 'info' | 'primary' | 'muted'
  halo?: boolean
  pulse?: boolean
  label?: string
}) {
  const color = `var(--wb-${tone === 'muted' ? 'text-muted' : tone})`
  return (
    <span
      className="ds-dot"
      data-halo={halo ? 'true' : undefined}
      data-pulse={pulse ? 'true' : undefined}
      style={{ color }}
      role={label ? 'img' : undefined}
      aria-label={label}
    />
  )
}

export interface PanelProps {
  title?: ReactNode
  actions?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  label?: string
}

export function Panel({ title, actions, footer, children, className, bodyClassName, label }: PanelProps) {
  return (
    <section className={`ds-panel${className ? ` ${className}` : ''}`} aria-label={label}>
      {title || actions ? (
        <header className="ds-panel__header">
          {typeof title === 'string' ? <h2 className="ds-panel__title">{title}</h2> : title}
          {actions ? <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>{actions}</div> : null}
        </header>
      ) : null}
      <div className={`ds-panel__body${bodyClassName ? ` ${bodyClassName}` : ''}`}>{children}</div>
      {footer ? <footer className="ds-panel__footer">{footer}</footer> : null}
    </section>
  )
}
