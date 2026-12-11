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
import { useReleaseMessage } from '../hooks/useReleaseMessage'
import {
  parseReleaseRecipients,
  validateReleaseRecipients,
} from '../lib/recipients'
import { describeReleaseChanges } from '../lib/releaseChanges'
import type { ReleaseRelayConfig } from '../lib/releaseChanges'
import { RELEASE_NO_UNDO_NOTE } from '@/lib/releaseCopy'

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
  const [rawRecipients, setRawRecipients] = useState('')
  const [validationError, setValidationError] = useState<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const { mutateAsync, isPending, error, reset } = useReleaseMessage()

  const parsed = useMemo(
    () => parseReleaseRecipients(rawRecipients),
    [rawRecipients],
  )
  const changes = useMemo(
    () =>
      describeReleaseChanges({
        preserveMessageIDs: relay.preserveMessageIDs,
        returnPath: relay.returnPath,
        overrideFrom: relay.overrideFrom,
      }),
    [
      relay.preserveMessageIDs,
      relay.returnPath,
      relay.overrideFrom,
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
        `Aceptado por ${relay.smtpServer || 'el relay configurado'}`,
      )
    } catch {
      // The server error stays inside the dialog; the user can retry manually.
    }
  }

  const recipientSummary =
    parsed.recipients.length === 0
      ? 'Ningún destinatario válido.'
      : `${parsed.recipients.length} ${
          parsed.recipients.length === 1
            ? 'destinatario válido'
            : 'destinatarios válidos'
        }.`
  const recipientsErrorId = `${recipientsId}-error`
  const recipientsHintId = `${recipientsId}-hint`
  const recipientsCountId = `${recipientsId}-count`
  const describedBy = [
    recipientsHintId,
    recipientsCountId,
    validationError ? recipientsErrorId : null,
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
              <DialogTitle>Reenviar a SMTP real</DialogTitle>
              <Badge variant="outline" className="font-mono text-[10px] font-normal">
                Mailpit · en vivo
              </Badge>
            </div>
            <DialogDescription>
              Sale de Mailpit y se entrega al relay configurado.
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
                  <p className="text-sm font-medium">Relay no configurado</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Se configura al arrancar Mailpit. No se puede reenviar
                    desde esta instancia.
                  </p>
                  <Button asChild variant="outline" size="sm" className="mt-2.5">
                    <Link to="/ajustes/entrega">Ir a Ajustes › Entrega</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor={recipientsId}>Destinatarios</Label>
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
                  placeholder="uno@dominio.test, dos@dominio.test"
                  aria-invalid={validationError ? true : undefined}
                  aria-describedby={describedBy}
                  className="field-sizing-fixed min-h-16 resize-y font-mono text-xs"
                />
                <p
                  id={recipientsHintId}
                  className="text-xs leading-relaxed text-muted-foreground"
                >
                  Separa los emails con coma, espacio o salto de línea. Se
                  eliminan los duplicados.
                </p>
                <p
                  id={recipientsCountId}
                  aria-live="polite"
                  className="text-xs text-muted-foreground"
                >
                  {recipientSummary}
                </p>
                {validationError ? (
                  <p
                    id={recipientsErrorId}
                    role="alert"
                    className="text-xs text-destructive"
                  >
                    {validationError}
                  </p>
                ) : null}
              </div>
            )}

            <Separator />

            <section aria-labelledby={summaryHeadingId}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 id={summaryHeadingId} className="text-sm font-medium">
                  Relay
                </h3>
                {relay.relayEnabled ? (
                  <Link
                    to="/ajustes/entrega"
                    className="inline-flex items-center gap-1 text-xs text-primary underline-offset-4 hover:underline"
                  >
                    Ver en Ajustes › Entrega
                  </Link>
                ) : null}
              </div>
              <dl className="mt-2 divide-y divide-border-soft rounded-lg border border-border-soft">
                {[
                  ['Servidor SMTP', relay.smtpServer],
                  ['Return-Path', relay.returnPath],
                  ['Allowlist', relay.allowedRecipients],
                  ['Blocklist', relay.blockedRecipients],
                  ['Override From', relay.overrideFrom],
                  [
                    'Preserve Message IDs',
                    relay.preserveMessageIDs ? 'Sí' : 'No',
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
                    Qué cambia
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
                  Mailpit puede tener auto-relay activo y haber reenviado este
                  mensaje al recibirlo. El workbench no puede verificarlo desde{' '}
                  <span className="font-mono text-[11px]">/webui</span>: el
                  mensaje podría haber salido ya.
                </div>

                <p className="text-xs leading-relaxed text-muted-foreground">
                  {RELEASE_NO_UNDO_NOTE}
                </p>
              </>
            ) : null}

            {error ? (
              <Alert variant="destructive">
                <AlertTitle>No se pudo reenviar</AlertTitle>
                <AlertDescription>
                  {describeMailpitError(error, 'release')}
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
              Cancelar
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
                    Reenviando…
                  </>
                ) : (
                  'Reenviar'
                )}
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
