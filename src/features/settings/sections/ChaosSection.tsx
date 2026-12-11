import { useId, useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, HelpCircle, Info, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import type { ChaosTriggers } from '@/api/types'
import { ErrorState } from '@/components/ErrorState'
import { StatusBadge } from '@/components/StatusBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Slider } from '@/components/ui/slider'
import {
  CHAOS_TRIGGERS,
  hasChaosErrors,
  isChaosDirty,
  toChaosDraft,
  toChaosTriggers,
  triggerEffect,
  validateChaosDraft,
  type ChaosDraft,
  type ChaosFieldErrorKey,
  type ChaosFieldErrors,
  type ChaosTriggerKey,
} from '@/features/chaos/lib/chaos'
import { useChaos, useSetChaos } from '@/features/chaos/queries'
import { useCapabilities } from '@/features/instance/queries'
import { SettingsSection } from '../components/SettingsSection'

const CHAOS_DESCRIPTION =
  'Simula rechazos SMTP en la ingesta y la autenticación. No afecta al Send API ni a release.'

const CODE_HELP = '4xx temporal · 5xx permanente'

function ChaosSkeleton() {
  return (
    <div
      className="mt-4 space-y-4"
      role="status"
      aria-label="Cargando configuración de Chaos"
    >
      {CHAOS_TRIGGERS.map(({ key }) => (
        <div
          key={key}
          className="space-y-2 border-b border-border-soft pb-4 last:border-0"
        >
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-full max-w-64" />
          <div className="flex flex-wrap items-end gap-3 pt-1">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-full max-w-64" />
          </div>
        </div>
      ))}
    </div>
  )
}

function DisabledCallout() {
  return (
    <div
      role="status"
      className="mt-4 flex items-start gap-3 rounded-lg border border-border-soft bg-muted/40 px-3 py-3"
    >
      <Info
        className="mt-0.5 size-4 shrink-0"
        style={{ color: 'var(--wb-info)' }}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium">
            Chaos no está habilitado en Mailpit
          </p>
          <StatusBadge tone="neutral" icon="minus">
            Deshabilitado
          </StatusBadge>
        </div>
        <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-muted-foreground">
          Chaos se habilita al arrancar Mailpit con{' '}
          <code className="font-mono text-[11px]">--enable-chaos</code> (o{' '}
          <code className="font-mono text-[11px]">MP_ENABLE_CHAOS=true</code>).
          No se puede activar desde esta interfaz; por eso aquí no se muestran
          controles.
        </p>
      </div>
    </div>
  )
}

function UnknownCallout({ onRetry }: { onRetry: () => void }) {
  return (
    <div
      role="status"
      className="mt-4 flex items-start gap-3 rounded-lg border border-border-soft bg-muted/40 px-3 py-3"
    >
      <HelpCircle
        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium">
            No se pudo leer la configuración de Mailpit
          </p>
          <StatusBadge tone="neutral" icon="help">
            Desconocido
          </StatusBadge>
        </div>
        <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-muted-foreground">
          No se puede confirmar si Chaos está habilitado, así que no se
          muestran controles. Reintenta leer la configuración de Mailpit.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-2"
          onClick={onRetry}
        >
          Reintentar
        </Button>
      </div>
    </div>
  )
}

function ChaosEditor() {
  const chaosQuery = useChaos({ enabled: true })
  const setChaos = useSetChaos()
  const baseId = useId()
  const [form, setForm] = useState<{
    draft: ChaosDraft
    baseline: ChaosDraft
  } | null>(null)
  const [errors, setErrors] = useState<ChaosFieldErrors>({})
  const [saveError, setSaveError] = useState<unknown>(null)

  const serverDraft = useMemo(
    () => (chaosQuery.data ? toChaosDraft(chaosQuery.data) : null),
    [chaosQuery.data],
  )

  if (chaosQuery.isPending) return <ChaosSkeleton />

  if (chaosQuery.isError && !chaosQuery.data) {
    return (
      <ErrorState
        className="min-h-[220px]"
        title="No se pudo cargar la configuración de Chaos"
        message={describeMailpitError(chaosQuery.error)}
        onRetry={() => void chaosQuery.refetch()}
      />
    )
  }

  if (!serverDraft) return <ChaosSkeleton />

  const currentForm = form ?? { draft: serverDraft, baseline: serverDraft }
  const dirty = isChaosDirty(currentForm.draft, currentForm.baseline)
  const remoteChanged = isChaosDirty(currentForm.baseline, serverDraft)

  const updateField = (
    key: ChaosTriggerKey,
    field: ChaosFieldErrorKey,
    value: string,
  ) => {
    setForm((current) => {
      const base = current ?? {
        draft: serverDraft,
        baseline: serverDraft,
      }
      return {
        ...base,
        draft: {
          ...base.draft,
          [key]: { ...base.draft[key], [field]: value },
        },
      }
    })
    setErrors((current) => {
      if (!current[key]?.[field]) return current
      const nextTrigger = { ...current[key] }
      delete nextTrigger[field]
      const next = { ...current }
      if (Object.keys(nextTrigger).length === 0) delete next[key]
      else next[key] = nextTrigger
      return next
    })
    setSaveError(null)
  }

  const save = async (payload: ChaosTriggers, message: string) => {
    setSaveError(null)
    try {
      const updated = await setChaos.mutateAsync(payload)
      const nextDraft = toChaosDraft(updated)
      setForm({ draft: nextDraft, baseline: nextDraft })
      setErrors({})
      toast.success(message)
    } catch (error) {
      setSaveError(error)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (setChaos.isPending) return

    setSaveError(null)
    const nextErrors = validateChaosDraft(currentForm.draft)
    setErrors(nextErrors)
    if (hasChaosErrors(nextErrors)) return

    void save(
      toChaosTriggers(currentForm.draft),
      'Cambios de Chaos guardados.',
    )
  }

  const disableAll = () => {
    if (setChaos.isPending) return

    setSaveError(null)
    const draft: ChaosDraft = {
      Sender: { ...currentForm.draft.Sender, probability: '0' },
      Recipient: { ...currentForm.draft.Recipient, probability: '0' },
      Authentication: { ...currentForm.draft.Authentication, probability: '0' },
    }
    setForm({ ...currentForm, draft })

    const nextErrors = validateChaosDraft(draft)
    setErrors(nextErrors)
    if (hasChaosErrors(nextErrors)) return

    void save(
      toChaosTriggers(draft),
      'Chaos desactivado: los tres triggers están a 0 %.',
    )
  }

  const reloadFromServer = () => {
    setForm({ draft: serverDraft, baseline: serverDraft })
    setErrors({})
    setSaveError(null)
  }

  return (
    <form
      noValidate
      aria-busy={setChaos.isPending}
      onSubmit={submit}
      className="mt-4"
    >
      <div className="flex items-start gap-2 rounded-md border border-border-soft bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
        <Info
          className="mt-0.5 size-3.5 shrink-0"
          style={{ color: 'var(--wb-info)' }}
          aria-hidden="true"
        />
        <p>
          La API de Mailpit no tiene un interruptor global: una probabilidad de
          0 % desactiva cada trigger. Los cambios afectan a toda la instancia y
          no hay auto-desactivación ni historial.
        </p>
      </div>

      {remoteChanged ? (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-xs"
          style={{
            color: 'var(--wb-warning)',
            borderColor:
              'color-mix(in srgb, var(--wb-warning) 32%, transparent)',
            backgroundColor:
              'color-mix(in srgb, var(--wb-warning) 10%, transparent)',
          }}
        >
          <AlertTriangle
            className="size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span className="font-sans">
            Los valores cambiaron en Mailpit. Tus cambios locales no se
            sobrescribieron.
          </span>
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0 text-current"
            onClick={reloadFromServer}
          >
            Recargar
          </Button>
        </div>
      ) : null}

      <div className="mt-4 divide-y divide-border-soft border-y border-border-soft">
        {CHAOS_TRIGGERS.map(({ key, label, description, note }) => {
          const trigger = currentForm.draft[key]
          const triggerErrors = errors[key]
          const suffix = key.toLowerCase()
          const codeId = `${baseId}-${suffix}-code`
          const codeHelpId = `${baseId}-${suffix}-code-help`
          const codeErrorId = `${baseId}-${suffix}-code-error`
          const probabilityId = `${baseId}-${suffix}-probability`
          const probabilityErrorId = `${baseId}-${suffix}-probability-error`
          const effectId = `${baseId}-${suffix}-effect`

          const parsedProbability = Number(trigger.probability)
          const validProbability =
            Number.isInteger(parsedProbability) &&
            parsedProbability >= 0 &&
            parsedProbability <= 100
          const sliderValue = validProbability ? parsedProbability : 0

          const codeDescribedBy = [
            codeHelpId,
            triggerErrors?.errorCode ? codeErrorId : null,
          ]
            .filter(Boolean)
            .join(' ')
          const probabilityDescribedBy = [
            effectId,
            triggerErrors?.probability ? probabilityErrorId : null,
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <fieldset key={key} className="py-4 first:pt-0 last:pb-0">
              <legend className="text-sm font-semibold">{label}</legend>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {description}
              </p>
              {note ? (
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {note}
                </p>
              ) : null}

              <div className="mt-3 grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
                <div className="space-y-1.5">
                  <Label
                    htmlFor={codeId}
                    className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase"
                  >
                    Código de error
                  </Label>
                  <Input
                    id={codeId}
                    type="number"
                    inputMode="numeric"
                    min={400}
                    max={599}
                    step={1}
                    value={trigger.errorCode}
                    disabled={setChaos.isPending}
                    onChange={(event) =>
                      updateField(key, 'errorCode', event.target.value)
                    }
                    aria-invalid={triggerErrors?.errorCode ? true : undefined}
                    aria-describedby={codeDescribedBy}
                    className="w-24 font-mono tabular-nums"
                  />
                  <p
                    id={codeHelpId}
                    className="text-xs text-muted-foreground"
                  >
                    {CODE_HELP}
                  </p>
                  {triggerErrors?.errorCode ? (
                    <p
                      id={codeErrorId}
                      role="alert"
                      className="text-xs text-destructive"
                    >
                      {triggerErrors.errorCode}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor={probabilityId}
                    className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase"
                  >
                    Probabilidad
                  </Label>
                  <div className="flex items-center gap-3">
                    <Slider
                      value={[sliderValue]}
                      min={0}
                      max={100}
                      step={1}
                      disabled={setChaos.isPending}
                      onValueChange={([value]) =>
                        updateField(key, 'probability', String(value))
                      }
                      thumbProps={{
                        'aria-label': `Probabilidad de ${label}`,
                        'aria-valuetext': validProbability
                          ? `${parsedProbability} por ciento`
                          : 'Valor no válido',
                        'aria-describedby': effectId,
                      }}
                      className="min-w-0 flex-1"
                    />
                    <div className="flex items-center gap-1">
                      <Input
                        id={probabilityId}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={100}
                        step={1}
                        value={trigger.probability}
                        disabled={setChaos.isPending}
                        onChange={(event) =>
                          updateField(key, 'probability', event.target.value)
                        }
                        aria-invalid={
                          triggerErrors?.probability ? true : undefined
                        }
                        aria-describedby={probabilityDescribedBy}
                        className="w-16 font-mono tabular-nums"
                      />
                      <span
                        className="font-mono text-[11px] text-muted-foreground"
                        aria-hidden="true"
                      >
                        %
                      </span>
                    </div>
                  </div>
                  <p
                    id={effectId}
                    className="text-xs text-muted-foreground"
                  >
                    {triggerEffect(trigger)}
                  </p>
                  {triggerErrors?.probability ? (
                    <p
                      id={probabilityErrorId}
                      role="alert"
                      className="text-xs text-destructive"
                    >
                      {triggerErrors.probability}
                    </p>
                  ) : null}
                </div>
              </div>
            </fieldset>
          )
        })}
      </div>

      {saveError ? (
        <Alert variant="destructive" className="mt-4">
          <AlertTitle>No se pudo guardar el cambio</AlertTitle>
          <AlertDescription>
            {describeMailpitError(saveError)}
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-border-soft bg-muted/40 p-3">
        <Button
          type="submit"
          disabled={!dirty || setChaos.isPending}
          aria-busy={setChaos.isPending}
        >
          {setChaos.isPending ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Guardando…
            </>
          ) : (
            'Guardar cambios'
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={setChaos.isPending}
          onClick={disableAll}
        >
          Desactivar todo
        </Button>
        <p
          className="text-xs text-muted-foreground sm:ml-auto"
          aria-live="polite"
        >
          {dirty ? 'Hay cambios sin guardar.' : 'Sin cambios pendientes.'}
        </p>
      </div>
    </form>
  )
}

export function ChaosSection() {
  const capabilities = useCapabilities()
  // `chaosStatus` is the real three-state gate; the fallback keeps the section
  // usable for callers that only expose the boolean flag.
  const chaosStatus =
    capabilities.chaosStatus ??
    (capabilities.chaosEnabled ? 'enabled' : 'disabled')
  const { refetchWebUi } = capabilities

  return (
    <SettingsSection
      title="Chaos"
      description={CHAOS_DESCRIPTION}
      provenance={
        chaosStatus === 'enabled'
          ? 'mailpit-live'
          : chaosStatus === 'disabled'
            ? 'mailpit-readonly'
            : undefined
      }
    >
      {chaosStatus === 'loading' ? <ChaosSkeleton /> : null}
      {chaosStatus === 'unknown' ? (
        <UnknownCallout onRetry={() => void refetchWebUi()} />
      ) : null}
      {chaosStatus === 'disabled' ? <DisabledCallout /> : null}
      {chaosStatus === 'enabled' ? <ChaosEditor /> : null}
    </SettingsSection>
  )
}
