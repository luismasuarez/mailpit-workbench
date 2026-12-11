import { useId, useState, type RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import { keys } from '@/api/keys'
import { renameTag } from '@/api/tags'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isProjectTag } from '@/lib/tags'
import { pluralize } from '@/lib/format'

export interface RenameTagDialogProps {
  tag: string
  count: number
  existingTags: string[]
  returnFocus: HTMLElement | null
  fallbackFocus?: RefObject<HTMLElement | null>
  onClose: () => void
}

export function RenameTagDialog({
  tag,
  count,
  existingTags,
  returnFocus,
  fallbackFocus,
  onClose,
}: RenameTagDialogProps) {
  const queryClient = useQueryClient()
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()
  const [name, setName] = useState(tag)
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const trimmed = name.trim()
  const validationError = !trimmed
    ? 'Escribe un nombre para el tag.'
    : isProjectTag(trimmed)
      ? 'Un tag de proyecto no se puede renombrar aquí.'
      : existingTags.some(
            (existing) =>
              existing !== tag &&
              existing.toLocaleLowerCase('es') === trimmed.toLocaleLowerCase('es'),
          )
        ? 'Ya existe un tag con ese nombre.'
        : null
  const unchanged = trimmed === tag
  const canSubmit = !saving && !validationError && !unchanged
  const describedBy = `${hintId}${validationError ? ` ${errorId}` : ''}`

  const submit = async () => {
    if (!canSubmit) return

    setSaving(true)
    setSubmitError(null)
    try {
      await renameTag(tag, trimmed)
      await queryClient.invalidateQueries({ queryKey: keys.info })
      await queryClient.invalidateQueries({ queryKey: keys.allMessages })
      toast.success('Tag renombrado', {
        description: `${tag} → ${trimmed}`,
      })
      setSaving(false)
      onClose()
    } catch (cause) {
      setSaving(false)
      setSubmitError(describeMailpitError(cause))
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !saving) onClose()
      }}
    >
      <DialogContent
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
        <DialogHeader>
          <DialogTitle>Renombrar tag</DialogTitle>
          <DialogDescription>
            Se renombra en todos los mensajes que lo usan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-2">
            <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
              Tag actual
            </p>
            <p className="mt-0.5 font-mono text-xs break-all">{tag}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {count} {pluralize(count, 'mensaje', 'mensajes')}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={inputId}>Nuevo nombre</Label>
            <Input
              id={inputId}
              value={name}
              autoFocus
              disabled={saving}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={validationError ? true : undefined}
              aria-describedby={describedBy}
              onChange={(event) => {
                setName(event.target.value)
                if (submitError) setSubmitError(null)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void submit()
                }
              }}
            />
            <p
              id={hintId}
              className="text-xs leading-relaxed text-muted-foreground"
            >
              Se aplica a todos los mensajes con este tag. Los tags de proyecto
              no se renombran aquí.
            </p>
            {validationError ? (
              <p id={errorId} role="alert" className="text-xs text-destructive">
                {validationError}
              </p>
            ) : null}
          </div>

          {submitError ? (
            <p role="alert" className="text-xs text-destructive">
              {submitError}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={saving}>
              Cancelar
            </Button>
          </DialogClose>
          <Button
            onClick={() => void submit()}
            disabled={!canSubmit}
            aria-busy={saving}
          >
            {saving ? 'Renombrando…' : 'Renombrar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
