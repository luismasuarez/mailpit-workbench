import { CircleAlert, CircleCheck, CircleHelp } from 'lucide-react';
import { cn } from '../../lib/cn';

export type StatusTone = 'success' | 'danger' | 'warning' | 'neutral';

export interface StatusBadgeProps {
  tone: StatusTone;
  label: string;
  title?: string | undefined;
}

const ICONS = {
  success: CircleCheck,
  danger: CircleAlert,
  warning: CircleAlert,
  neutral: CircleHelp,
} as const;

export function StatusBadge({ tone, label, title }: StatusBadgeProps) {
  const Icon = ICONS[tone];

  return (
    <span className={cn('status-badge', `status-badge--${tone}`)} title={title}>
      <Icon size={12} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
