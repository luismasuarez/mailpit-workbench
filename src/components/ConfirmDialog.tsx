import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button } from './ds/Button'
import { Icon } from './ds/Icon'
import './confirm-dialog.css'

export interface ConfirmDialogProps {
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'default' | 'destructive'
  /** When set, the confirm button stays disabled until the user types this exact text. */
  confirmPhrase?: string
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancelar',
  tone = 'default',
  confirmPhrase,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('')
  const dialogRef = useRef<HTMLDivElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const matches = !confirmPhrase || typed === confirmPhrase

  useEffect(() => {
    confirmRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key !== 'Tab') return
      const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button, input, [href], select, textarea, [tabindex]:not([tabindex="-1"])',
      )
      if (!nodes || nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="wb-dialog__scrim" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        className="wb-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="wb-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="wb-dialog__head">
          <span className="wb-dialog__icon" data-tone={tone}>
            <Icon name={tone === 'destructive' ? 'alert-triangle' : 'check'} size={16} />
          </span>
          <h2 id="wb-dialog-title" className="wb-dialog__title">
            {title}
          </h2>
          <button type="button" className="ds-icon-btn" aria-label="Cerrar" onClick={onClose}>
            <Icon name="x" size={16} />
          </button>
        </header>

        <div className="wb-dialog__body">{children}</div>

        {confirmPhrase ? (
          <label className="wb-dialog__phrase">
            <span>
              Escribe <code className="wb-mono">{confirmPhrase}</code> para confirmar
            </span>
            <input
              className="ds-input wb-mono"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        ) : null}

        <footer className="wb-dialog__foot">
          <Button onClick={onClose}>{cancelLabel}</Button>
          <Button
            ref={confirmRef}
            variant={tone === 'destructive' ? 'destructive' : 'primary'}
            disabled={!matches}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </footer>
      </div>
    </div>
  )
}
