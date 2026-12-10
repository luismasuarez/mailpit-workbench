import { useEffect, useRef } from 'react'
import { Icon } from './ds/Icon'

export interface DeleteDialogProps {
  open: boolean
  subject: string
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteDialog({
  open,
  subject,
  busy,
  onCancel,
  onConfirm,
}: DeleteDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }

    document.addEventListener('keydown', onKeyDown)
    cancelRef.current?.focus()

    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, busy, onCancel])

  if (!open) return null

  return (
    <div
      className="dialog-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel()
      }}
    >
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-description"
      >
        <div className="dialog__icon">
          <Icon name="trash" size={18} />
        </div>
        <h2 id="delete-dialog-title">Eliminar mensaje</h2>
        <p id="delete-dialog-description">
          Se eliminará <strong>{subject || 'este mensaje'}</strong> de Mailpit. Esta
          acción no se puede deshacer.
        </p>
        <div className="dialog__actions">
          <button
            ref={cancelRef}
            type="button"
            className="button button--ghost"
            onClick={onCancel}
            disabled={busy}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="button button--danger"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  )
}
