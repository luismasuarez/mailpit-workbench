import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router-dom'
import { ErrorState } from '@/components/ErrorState'
import { useI18n } from '@/app/i18n-context'
import type { Translate } from '@/lib/i18n/translate'

function errorDetail(error: unknown, t: Translate): string {
  if (isRouteErrorResponse(error)) {
    const status = [String(error.status), error.statusText].filter(Boolean).join(' ')
    return status || t('errorBoundary.routeError')
  }
  if (error instanceof Error && error.message.trim()) return error.message
  return t('errorBoundary.unknown')
}

export function RouteErrorBoundary() {
  const { t } = useI18n()
  const error = useRouteError()
  const navigate = useNavigate()
  const message = import.meta.env.DEV
    ? errorDetail(error, t)
    : t('errorBoundary.unexpected')

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-6">
      <ErrorState
        title={t('errorBoundary.title')}
        message={message}
        retryLabel={t('errorBoundary.reload')}
        onRetry={() => window.location.reload()}
        backLabel={t('errorBoundary.backHome')}
        onBack={() => navigate('/')}
      />
    </div>
  )
}
