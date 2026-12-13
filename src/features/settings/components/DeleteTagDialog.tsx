import { useId, useState, type RefObject } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import { keys } from '@/api/keys'
import { deleteTag } from '@/api/tags'
import { useI18n } from '@/app/i18n-context'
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
  const { plural, t } = useI18n()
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
      toast.success(t('tags.admin.delete.toast'), { description: tag })
      setSaving(false)
      onClose()
    } catch (cause) {
      setSaving(false)
      setError(describeMailpitError(cause, undefined, t))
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
          <AlertDialogTitle>{t('tags.admin.delete.title')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('tags.admin.delete.description')}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-3">
          <p className="text-sm">
            {t('tags.admin.delete.bodyBefore')}{' '}
            <span className="font-mono break-all">{tag}</span>{' '}
            {t('tags.admin.delete.bodyAfter', {
              messages: plural('tags.messages', count),
            })}
          </p>
          {project ? (
            <p className="text-sm text-muted-foreground">
              {t('tags.admin.delete.projectWarning')}
            </p>
          ) : null}

          {project ? (
            <div className="space-y-1.5">
              <Label htmlFor={inputId}>
                {t('common.typeToConfirmBefore')}{' '}
                <span className="font-mono break-all">{tag}</span>{' '}
                {t('common.typeToConfirmAfter')}
              </Label>
              <Input
                id={inputId}
                value={phrase}
                disabled={saving}
                autoComplete="off"
                spellCheck={false}
                aria-label={t('common.typeToConfirm', { phrase: tag })}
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
                {t('tags.admin.delete.hint')}
              </p>
              {mismatch ? (
                <p
                  id={`${hintId}-error`}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {t('tags.admin.delete.mismatch')}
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
          <AlertDialogCancel disabled={saving}>
            {t('common.cancel')}
          </AlertDialogCancel>
          <Button
            variant="destructive"
            onClick={() => void remove()}
            disabled={!canDelete}
            aria-busy={saving}
          >
            {saving
              ? t('tags.admin.delete.deleting')
              : t('tags.admin.delete.submit')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
