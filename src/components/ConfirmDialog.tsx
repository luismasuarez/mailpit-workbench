import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'

export interface ConfirmDialogProps {
  title: string
  confirmLabel: string
  tone?: 'default' | 'destructive'
  busy?: boolean
  confirmPhrase?: string
  onClose: () => void
  onConfirm: () => void
  children: React.ReactNode
}

export function ConfirmDialog({
  title,
  confirmLabel,
  tone = 'default',
  busy = false,
  confirmPhrase,
  onClose,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const [phrase, setPhrase] = useState('')
  const canConfirm = !confirmPhrase || phrase.trim().toLowerCase() === confirmPhrase.toLowerCase()

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription className="sr-only">
            Confirma la acción destructiva.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-3 text-sm text-muted-foreground">{children}</div>

        {confirmPhrase ? (
          <label className="grid gap-1.5 text-xs text-muted-foreground">
            Escribe <span className="font-mono text-foreground">{confirmPhrase}</span> para
            confirmar
            <Input
              value={phrase}
              onChange={(event) => setPhrase(event.target.value)}
              autoFocus
              aria-label={`Escribe ${confirmPhrase} para confirmar`}
            />
          </label>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} onClick={onClose}>
            Cancelar
          </AlertDialogCancel>
          <AlertDialogAction
            disabled={busy || !canConfirm}
            className={
              tone === 'destructive'
                ? 'bg-destructive text-white hover:bg-destructive/90'
                : undefined
            }
            onClick={(event) => {
              if (busy || !canConfirm) {
                event.preventDefault()
                return
              }
              onConfirm()
            }}
          >
            {busy ? 'Procesando…' : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
