import { isRouteErrorResponse, useNavigate, useRouteError } from 'react-router-dom'
import { ErrorState } from '@/components/ErrorState'

function errorDetail(error: unknown): string {
  if (isRouteErrorResponse(error)) {
    const status = [String(error.status), error.statusText].filter(Boolean).join(' ')
    return status || 'Error de ruta.'
  }
  if (error instanceof Error && error.message.trim()) return error.message
  return 'Error desconocido.'
}

export function RouteErrorBoundary() {
  const error = useRouteError()
  const navigate = useNavigate()
  const message = import.meta.env.DEV
    ? errorDetail(error)
    : 'La aplicación encontró un error inesperado.'

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-6">
      <ErrorState
        title="No se pudo cargar la aplicación"
        message={message}
        retryLabel="Recargar"
        onRetry={() => window.location.reload()}
        backLabel="Volver al inicio"
        onBack={() => navigate('/')}
      />
    </div>
  )
}
