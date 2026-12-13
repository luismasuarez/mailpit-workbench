import { useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { Info, Loader2, Send } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { useI18n } from '@/app/i18n-context'
import { useReleaseMessage } from '../hooks/useReleaseMessage'
import {
  parseReleaseRecipients,
  validateReleaseRecipients,
  type ReleaseRecipientsError,
} from '../lib/recipients'
import { describeReleaseChanges } from '../lib/releaseChanges'
import type { ReleaseRelayConfig } from '../lib/releaseChanges'
import { RELEASE_NO_UNDO_NOTE_KEY } from '@/lib/releaseCopy'

export interface ReleaseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  messageId: string
  relay: ReleaseRelayConfig
}

export function ReleaseDialog({
  open,
  onOpenChange,
  messageId,
  relay,
}: ReleaseDialogProps) {
  const recipientsId = useId()
  const summaryHeadingId = useId()
  const changesHeadingId = useId()
  const { t, plural } = useI18n()
  const [rawRecipients, setRawRecipients] = useState('')
  const [validationError, setValidationError] =
    useState<ReleaseRecipientsError | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const { mutateAsync, isPending, error, reset } = useReleaseMessage()

  const parsed = useMemo(
    () => parseReleaseRecipients(rawRecipients),
    [rawRecipients],
  )
  const changes = useMemo(
    () =>
      describeReleaseChanges(
        {
          preserveMessageIDs: relay.preserveMessageIDs,
          returnPath: relay.returnPath,
          overrideFrom: relay.overrideFrom,
        },
        t,
      ),
    [
      relay.preserveMessageIDs,
      relay.returnPath,
      relay.overrideFrom,
      t,
    ],
  )

  const resetForm = () => {
    setRawRecipients('')
    setValidationError(null)
    reset()
  }

  const close = () => {
    if (isPending) return
    resetForm()
    onOpenChange(false)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!relay.relayEnabled || isPending) return

    const nextError = validateReleaseRecipients(parsed)
    if (nextError) {
      setValidationError(nextError)
      return
    }

    setValidationError(null)
    try {
      await mutateAsync({ id: messageId, to: parsed.recipients })
      resetForm()
      onOpenChange(false)
      toast.success(
        t('message.release.accepted', {
          server: relay.smtpServer || t('message.release.configuredRelay'),
        }),
      )
    } catch {
      // The server error stays inside the dialog; the user can retry manually.
    }
  }

  const recipientSummary =
    parsed.recipients.length === 0
      ? t('message.release.noValidRecipients')
      : plural('message.release.validRecipients', parsed.recipients.length)
  const validationMessage = validationError
    ? t(
        validationError === 'required'
          ? 'message.release.error.required'
          : 'message.release.error.invalid',
      )
    : null
  const recipientsErrorId = `${recipientsId}-error`
  const recipientsHintId = `${recipientsId}-hint`
  const recipientsCountId = `${recipientsId}-count`
  const describedBy = [
    recipientsHintId,
    recipientsCountId,
    validationMessage ? recipientsErrorId : null,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && isPending) return
        if (!next) resetForm()
        onOpenChange(next)
      }}
    >
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] gap-0 bg-popover p-0 sm:max-w-[520px]"
        onOpenAutoFocus={(event) => {
          if (!relay.relayEnabled) return
          event.preventDefault()
          textareaRef.current?.focus()
        }}
      >
        <form
          noValidate
          aria-busy={isPending}
          onSubmit={(event) => void submit(event)}
          className="flex min-h-0 flex-col"
        >
          <DialogHeader className="gap-1 border-b border-border-soft p-6 pr-12">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle>{t('message.release.title')}</DialogTitle>
              <Badge variant="outline" className="font-mono text-[10px] font-normal">
                {t('message.release.liveBadge')}
              </Badge>
            </div>
            <DialogDescription>
              {t('message.release.description')}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
            {!relay.relayEnabled ? (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-border-soft bg-muted/40 px-3 py-2.5"
              >
                <Info
                  className="mt-0.5 size-4 shrink-0"
                  style={{ color: 'var(--wb-info)' }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    {t('message.release.relayNotConfiguredTitle')}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    {t('message.release.relayNotConfiguredDescription')}
                  </p>
                  <Button asChild variant="outline" size="sm" className="mt-2.5">
                    <Link to="/ajustes/entrega">
                      {t('message.release.goToSettings')}
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor={recipientsId}>{t('message.release.recipients')}</Label>
                <Textarea
                  id={recipientsId}
                  ref={textareaRef}
                  rows={2}
                  value={rawRecipients}
                  onChange={(event) => {
                    setRawRecipients(event.target.value)
                    if (validationError) setValidationError(null)
                  }}
                  disabled={isPending}
                  spellCheck={false}
                  autoComplete="off"
                  inputMode="email"
                  placeholder={t('message.release.recipientsPlaceholder')}
                  aria-invalid={validationError ? true : undefined}
                  aria-describedby={describedBy}
                  className="field-sizing-fixed min-h-16 resize-y font-mono text-xs"
                />
                <p
                  id={recipientsHintId}
                  className="text-xs leading-relaxed text-muted-foreground"
                >
                  {t('message.release.recipientsHint')}
                </p>
                <p
                  id={recipientsCountId}
                  aria-live="polite"
                  className="text-xs text-muted-foreground"
                >
                  {recipientSummary}
                </p>
                {validationMessage ? (
                  <p
                    id={recipientsErrorId}
                    role="alert"
                    className="text-xs text-destructive"
                  >
                    {validationMessage}
                  </p>
                ) : null}
              </div>
            )}

            <Separator />

            <section aria-labelledby={summaryHeadingId}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={summaryHeadingId} className="text-sm font-medium">
                  {t('message.release.relayTitle')}
                </h3>
                {relay.relayEnabled ? (
                  <Link
                    to="/ajustes/entrega"
                    className="inline-flex items-center gap-1 text-xs text-primary underline-offset-4 hover:underline"
                  >
                    {t('message.release.viewInSettings')}
                  </Link>
                ) : null}
              </div>
              <dl className="mt-2 divide-y divide-border-soft rounded-lg border border-border-soft">
                {[
                  [t('message.release.smtpServer'), relay.smtpServer],
                  [t('message.release.returnPath'), relay.returnPath],
                  [t('message.release.allowlist'), relay.allowedRecipients],
                  [t('message.release.blocklist'), relay.blockedRecipients],
                  [t('message.release.overrideFrom'), relay.overrideFrom],
                  [
                    t('message.release.preserveMessageIds'),
                    relay.preserveMessageIDs
                      ? t('message.release.yes')
                      : t('message.release.no'),
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="grid gap-1 px-3 py-2 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-center sm:gap-3"
                  >
                    <dt className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
                      {label}
                    </dt>
                    <dd
                      className="min-w-0 font-mono text-[11px] break-all"
                      title={value || '—'}
                    >
                      {value || '—'}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>

            {relay.relayEnabled ? (
              <>
                <Separator />

                <section aria-labelledby={changesHeadingId}>
                  <h3 id={changesHeadingId} className="text-sm font-medium">
                    {t('message.release.changesTitle')}
                  </h3>
                  <ul className="mt-2 space-y-1.5">
                    {changes.map((change) => (
                      <li
                        key={change.label}
                        className="flex items-start gap-2 text-xs leading-relaxed"
                      >
                        <Send
                          className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>
                          <span className="font-mono text-[11px] font-medium">
                            {change.label}
                          </span>{' '}
                          <span className="text-muted-foreground">
                            {change.detail}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <div
                  role="status"
                  className="rounded-lg border border-border-soft bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground"
                >
                  {t('message.release.autoRelayBefore')}{' '}
                  <span className="font-mono text-[11px]">/webui</span>
                  {t('message.release.autoRelayAfter')}
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t(RELEASE_NO_UNDO_NOTE_KEY)}
                </p>
              </>
            ) : null}

            {error ? (
              <Alert variant="destructive">
                <AlertTitle>{t('message.release.errorTitle')}</AlertTitle>
                <AlertDescription>
                  {describeMailpitError(error, 'release', t)}
                </AlertDescription>
              </Alert>
            ) : null}
          </div>

          <DialogFooter className="mx-0 mb-0 flex-row items-center justify-end gap-2 rounded-b-xl border-t border-border-soft bg-muted/50 p-4">
            <Button
              type="button"
              variant="outline"
              onClick={close}
              disabled={isPending}
            >
              {t('common.cancel')}
            </Button>
            {relay.relayEnabled ? (
              <Button
                type="submit"
                disabled={isPending}
                aria-busy={isPending}
              >
                {isPending ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    {t('message.release.submitting')}
                  </>
                ) : (
                  t('message.release.submit')
                )}
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
