import { useId, useState, type RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import { keys } from '@/api/keys'
import { deleteTag } from '@/api/tags'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { pluralize } from '@/lib/format'

export interface DeleteTagDialogProps {
  tag: string
  count: number
  project: boolean
  returnFocus: HTMLElement | null
  fallbackFocus?: RefObject<HTMLElement | null>
  onClose: () => void
}

export function DeleteTagDialog({
  tag,
  count,
  project,
  returnFocus,
  fallbackFocus,
  onClose,
}: DeleteTagDialogProps) {
  const queryClient = useQueryClient()
  const inputId = useId()
  const hintId = useId()
  const [phrase, setPhrase] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirmed = !project || phrase.trim() === tag
  const canDelete = !saving && confirmed
  const mismatch = project && phrase.trim().length > 0 && !confirmed

  const remove = async () => {
    if (!canDelete) return

    setSaving(true)
    setError(null)
    try {
      await deleteTag(tag)
      await queryClient.invalidateQueries({ queryKey: keys.info })
      await queryClient.invalidateQueries({ queryKey: keys.allMessages })
      toast.success('Tag eliminado', { description: tag })
      setSaving(false)
      onClose()
    } catch (cause) {
      setSaving(false)
      setError(describeMailpitError(cause))
    }
  }

  return (
    <AlertDialog
      open
      onOpenChange={(next) => {
        if (!next && !saving) onClose()
      }}
    >
      <AlertDialogContent
        className="sm:max-w-[440px]"
        aria-busy={saving}
        onCloseAutoFocus={(event) => {
          const target =
            returnFocus?.isConnected === true
              ? returnFocus
              : fallbackFocus?.current
          if (target?.isConnected) {
            event.preventDefault()
            target.focus()
          }
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Eliminar tag</AlertDialogTitle>
          <AlertDialogDescription>
            Quita el tag de Mailpit. No elimina mensajes.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-3">
          <p className="text-sm">
            El tag <span className="font-mono break-all">{tag}</span> se quita de{' '}
            {count} {pluralize(count, 'mensaje', 'mensajes')}; los mensajes no
            se eliminan.
          </p>
          {project ? (
            <p className="text-sm text-muted-foreground">
              Los mensajes que lo usan pasan a «Sin proyecto». Esta acción no se
              puede deshacer.
            </p>
          ) : null}

          {project ? (
            <div className="space-y-1.5">
              <Label htmlFor={inputId}>
                Escribe <span className="font-mono break-all">{tag}</span> para
                confirmar
              </Label>
              <Input
                id={inputId}
                value={phrase}
                disabled={saving}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={mismatch ? true : undefined}
                aria-describedby={`${hintId}${mismatch ? ` ${hintId}-error` : ''}`}
                onChange={(event) => setPhrase(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    void remove()
                  }
                }}
              />
              <p
                id={hintId}
                className="text-xs leading-relaxed text-muted-foreground"
              >
                Debe coincidir exactamente con el tag completo.
              </p>
              {mismatch ? (
                <p
                  id={`${hintId}-error`}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  El tag no coincide.
                </p>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => void remove()}
            disabled={!canDelete}
            aria-busy={saving}
          >
            {saving ? 'Eliminando…' : 'Eliminar tag'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
