import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

export function EmptyState({
  icon = 'inbox',
  title,
  children,
  action,
}: {
  icon?: IconName
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="ds-empty">
      <span className="ds-empty__icon">
        <Icon name={icon} size={20} />
      </span>
      <p className="ds-empty__title">{title}</p>
      {children ? <p className="ds-empty__text">{children}</p> : null}
      {action}
    </div>
  )
}
