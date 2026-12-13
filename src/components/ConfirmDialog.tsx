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
import { useI18n } from '@/app/i18n-context'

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
  const { t } = useI18n()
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
            {t('common.confirmDescription')}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-3 text-sm text-muted-foreground">{children}</div>

        {confirmPhrase ? (
          <label className="grid gap-1.5 text-xs text-muted-foreground">
            <span>
              {t('common.typeToConfirmBefore')}{' '}
              <span className="font-mono text-foreground">{confirmPhrase}</span>{' '}
              {t('common.typeToConfirmAfter')}
            </span>
            <Input
              value={phrase}
              onChange={(event) => setPhrase(event.target.value)}
              autoFocus
              aria-label={t('common.typeToConfirm', { phrase: confirmPhrase })}
            />
          </label>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} onClick={onClose}>
            {t('common.cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            variant={tone === 'destructive' ? 'destructive' : 'default'}
            disabled={busy || !canConfirm}
            onClick={(event) => {
              if (busy || !canConfirm) {
                event.preventDefault()
                return
              }
              onConfirm()
            }}
          >
            {busy ? t('common.processing') : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
