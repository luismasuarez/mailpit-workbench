import { Icon } from './ds/Icon'
import './toast.css'

export type ToastTone = 'success' | 'error'

export interface ToastState {
  id: number
  message: string
  tone: ToastTone
  actionLabel?: string
  onAction?: () => void
}

export interface ToastProps {
  toast: ToastState
  onDismiss: () => void
}

export function Toast({ toast, onDismiss }: ToastProps) {
  return (
    <div
      className={`toast${toast.tone === 'error' ? ' toast--error' : ''}`}
      role="status"
      aria-live="polite"
    >
      <Icon
        name={toast.tone === 'error' ? 'alert-triangle' : 'check'}
        size={14}
        className="toast__icon"
      />
      <span className="toast__message">{toast.message}</span>
      {toast.actionLabel && toast.onAction ? (
        <button
          type="button"
          className="toast__action"
          onClick={() => {
            toast.onAction?.()
            onDismiss()
          }}
        >
          {toast.actionLabel}
        </button>
      ) : null}
      <button
        type="button"
        className="toast__close"
        onClick={onDismiss}
        aria-label="Cerrar aviso"
      >
        <Icon name="x" size={12} />
      </button>
    </div>
  )
}
