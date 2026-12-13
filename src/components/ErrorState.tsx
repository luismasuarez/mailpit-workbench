import { AlertTriangle } from 'lucide-react'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/app/i18n-context'
import { cn } from '@/lib/utils'

export interface ErrorStateProps {
  title: string
  message: string
  onRetry?: () => void
  onBack?: () => void
  retryLabel?: string
  backLabel?: string
  className?: string
}

export function ErrorState({
  title,
  message,
  onRetry,
  onBack,
  retryLabel,
  backLabel,
  className,
}: ErrorStateProps) {
  const { t } = useI18n()

  return (
    <div
      role="alert"
      className={cn('flex w-full items-center justify-center p-4', className)}
    >
      <Empty className="border-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AlertTriangle />
          </EmptyMedia>
          <EmptyTitle>{title}</EmptyTitle>
          <EmptyDescription>{message}</EmptyDescription>
        </EmptyHeader>
        {onRetry || onBack ? (
          <EmptyContent>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {onRetry ? (
                <Button variant="outline" size="sm" onClick={onRetry}>
                  {retryLabel ?? t('common.retry')}
                </Button>
              ) : null}
              {onBack ? (
                <Button variant="ghost" size="sm" onClick={onBack}>
                  {backLabel ?? t('common.back')}
                </Button>
              ) : null}
            </div>
          </EmptyContent>
        ) : null}
      </Empty>
    </div>
  )
}
