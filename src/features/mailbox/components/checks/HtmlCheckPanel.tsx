import { useId, useMemo, useState } from 'react'
import { ChevronDown, ExternalLink, RefreshCw } from 'lucide-react'
import { describeMailpitError } from '@/api/errors'
import type {
  MailpitHtmlCheck,
  MailpitHtmlCheckResult,
  MailpitHtmlCheckWarning,
} from '@/api/types'
import { ErrorState } from '@/components/ErrorState'
import {
  StatusBadge,
  type StatusIcon,
  type StatusTone,
} from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useHtmlCheck } from '../../hooks/useHtmlCheck'
import {
  computeHtmlScore,
  formatPercent,
  platformOptions,
  type HtmlScoreBreakdown,
  type PlatformOption,
} from '../../lib/checks'
import { CheckRunning, SkippedCheck } from './CheckState'
import './checks.css'

export interface HtmlCheckPanelProps {
  messageId: string
  hasHtml: boolean
  loading: boolean
}

function supportBadge(support: string): {
  tone: StatusTone
  icon: StatusIcon
  label: string
} {
  switch (support.toLowerCase()) {
    case 'yes':
      return { tone: 'success', icon: 'check', label: 'Soportado' }
    case 'partial':
      return { tone: 'warning', icon: 'warning', label: 'Parcial' }
    case 'no':
      return { tone: 'error', icon: 'x', label: 'No soportado' }
    default:
      return { tone: 'neutral', icon: 'help', label: support || 'Desconocido' }
  }
}

function ScoreBar({ score }: { score: HtmlScoreBreakdown }) {
  const label = `Soportado ${formatPercent(score.supported)}, parcial ${formatPercent(
    score.partial,
  )}, no soportado ${formatPercent(score.unsupported)}`

  return (
    <div
      role="img"
      aria-label={label}
      className="flex h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <span
        className="wb-score-segment h-full bg-[var(--wb-success)]"
        style={{ width: `${score.supported}%` }}
      />
      <span
        className="wb-score-segment h-full bg-[var(--wb-warning)]"
        style={{ width: `${score.partial}%` }}
      />
      <span
        className="wb-score-segment h-full bg-[var(--wb-error)]"
        style={{ width: `${score.unsupported}%` }}
      />
    </div>
  )
}

function ScoreLegend({ score }: { score: HtmlScoreBreakdown }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-[var(--wb-success)]" aria-hidden="true" />
        Soportado
        <span className="wb-num font-mono text-[11px] text-foreground">
          {formatPercent(score.supported)}
        </span>
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-[var(--wb-warning)]" aria-hidden="true" />
        Parcial
        <span className="wb-num font-mono text-[11px] text-foreground">
          {formatPercent(score.partial)}
        </span>
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-[var(--wb-error)]" aria-hidden="true" />
        No soportado
        <span className="wb-num font-mono text-[11px] text-foreground">
          {formatPercent(score.unsupported)}
        </span>
      </li>
    </ul>
  )
}

function PlatformSwitches({
  options,
  disabled,
  onToggle,
}: {
  options: PlatformOption[]
  disabled: ReadonlySet<string>
  onToggle: (key: string, active: boolean) => void
}) {
  const prefix = useId()

  return (
    <fieldset className="mt-4 border-t border-border-soft pt-3">
      <legend className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
        Plataformas
      </legend>
      <p className="mt-1 text-[11px] text-muted-foreground">
        El score se recalcula en el navegador según las plataformas activas.
      </p>
      <div className="mt-1 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        {options.map((option) => {
          const inputId = `${prefix}-${option.key}`
          const active = !disabled.has(option.key)
          return (
            <div
              key={option.key}
              className="flex h-9 items-center justify-between gap-2 border-b border-border-soft"
            >
              <Label
                htmlFor={inputId}
                className="min-w-0 flex-1 truncate text-xs font-normal"
              >
                {option.label}
              </Label>
              <Switch
                id={inputId}
                checked={active}
                onCheckedChange={(checked) => onToggle(option.key, checked)}
                aria-label={`Plataforma ${option.label}`}
              />
            </div>
          )
        })}
      </div>
    </fieldset>
  )
}

function ResultRow({
  result,
  warning,
}: {
  result: MailpitHtmlCheckResult
  warning: MailpitHtmlCheckWarning
}) {
  const badge = supportBadge(result.Support)
  const note = warning.NotesByNumber[result.NoteNumber] ?? ''
  const platform =
    platformOptions({ [result.Platform]: [] })[0]?.label ?? result.Platform

  return (
    <TableRow className="h-10">
      <TableCell
        className="h-10 max-w-0 truncate font-mono text-[11px] text-muted-foreground"
        title={platform}
      >
        {platform || '—'}
      </TableCell>
      <TableCell className="h-10 max-w-0 truncate text-xs" title={result.Name}>
        {result.Name || result.Family || '—'}
      </TableCell>
      <TableCell className="h-10">
        <span title={note || badge.label}>
          <StatusBadge tone={badge.tone} icon={badge.icon}>
            {badge.label}
          </StatusBadge>
        </span>
      </TableCell>
      <TableCell className="h-10 font-mono text-[10px] text-muted-foreground">
        {result.NoteNumber ? `Nota ${result.NoteNumber}` : '—'}
      </TableCell>
    </TableRow>
  )
}

function WarningRow({
  warning,
  activePlatforms,
}: {
  warning: MailpitHtmlCheckWarning
  activePlatforms: ReadonlySet<string>
}) {
  const results = warning.Results.filter((result) =>
    activePlatforms.has(result.Platform),
  )

  return (
    <Collapsible className="border-b border-border-soft last:border-b-0">
      <div className="flex items-center gap-1">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            className="group flex min-h-10 min-w-0 flex-1 items-center gap-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronDown
              className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1 truncate text-[13px]" title={warning.Title}>
              {warning.Title || warning.Slug}
            </span>
            <span className="shrink-0 rounded border border-border-soft px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
              {warning.Category || 'html'}
            </span>
            <span className="wb-num shrink-0 font-mono text-[10px] text-muted-foreground">
              {formatPercent(warning.Score.Supported)} soportado
            </span>
          </button>
        </CollapsibleTrigger>
        {warning.URL ? (
          <a
            href={warning.URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 px-1 text-[10px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            title="Abrir esta comprobación en caniemail.com"
          >
            caniemail
            <ExternalLink className="size-3" aria-hidden="true" />
            <span className="visually-hidden"> (abre en una nueva pestaña)</span>
          </a>
        ) : null}
      </div>

      <CollapsibleContent className="wb-check-disclosure overflow-hidden">
        <div className="pb-3">
          {warning.Description ? (
            <p className="mb-2 max-w-[70ch] text-xs text-muted-foreground">
              {warning.Description}
            </p>
          ) : null}

          {results.length === 0 ? (
            <p className="py-2 text-xs text-muted-foreground">
              Sin resultados para las plataformas activas.
            </p>
          ) : (
            <Table className="table-fixed">
              <TableCaption className="sr-only">
                Resultados de {warning.Title || warning.Slug} por plataforma
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col" className="h-9 w-[160px] font-mono text-[10px] uppercase tracking-[0.12em]">
                    Plataforma
                  </TableHead>
                  <TableHead scope="col" className="h-9 font-mono text-[10px] uppercase tracking-[0.12em]">
                    Cliente
                  </TableHead>
                  <TableHead scope="col" className="h-9 w-[118px] font-mono text-[10px] uppercase tracking-[0.12em]">
                    Soporte
                  </TableHead>
                  <TableHead scope="col" className="h-9 w-[70px] font-mono text-[10px] uppercase tracking-[0.12em]">
                    Nota
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((result, index) => (
                  <ResultRow
                    key={`${result.Platform}-${result.Family}-${result.Version}-${index}`}
                    result={result}
                    warning={warning}
                  />
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function HtmlCheckReport({
  check,
  refreshing,
  error,
  onRecalculate,
  onRetry,
}: {
  check: MailpitHtmlCheck
  refreshing: boolean
  error: string | null
  onRecalculate: () => void
  onRetry: () => void
}) {
  const options = useMemo(() => platformOptions(check.Platforms), [check.Platforms])
  const [disabledPlatforms, setDisabledPlatforms] = useState<Set<string>>(
    () => new Set(),
  )

  const activePlatforms = useMemo(
    () =>
      new Set(
        options
          .map((option) => option.key)
          .filter((key) => !disabledPlatforms.has(key)),
      ),
    [options, disabledPlatforms],
  )
  const score = useMemo(
    () => computeHtmlScore(check, activePlatforms),
    [check, activePlatforms],
  )
  const noPlatforms = options.length > 0 && activePlatforms.size === 0

  function togglePlatform(key: string, active: boolean) {
    setDisabledPlatforms((previous) => {
      const next = new Set(previous)
      if (active) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <div className="p-3" aria-busy={refreshing}>
      {error ? (
        <div
          role="alert"
          className="mb-3 flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs"
        >
          <span className="min-w-0 truncate" title={error}>
            No se pudo recalcular: {error}
          </span>
          <Button variant="ghost" size="xs" onClick={onRetry}>
            Reintentar
          </Button>
        </div>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
            Compatibilidad HTML
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="wb-num text-[28px] leading-none font-semibold">
              {formatPercent(noPlatforms ? 0 : score.supported)}
            </span>
            <span className="text-xs text-muted-foreground">soportado</span>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="xs"
          disabled={refreshing}
          aria-busy={refreshing}
          onClick={onRecalculate}
        >
          <RefreshCw className={refreshing ? 'animate-spin' : undefined} />
          Recalcular
        </Button>
      </div>

      <div className="mt-3">
        <ScoreBar score={score} />
        <ScoreLegend score={score} />
      </div>

      <p className="mt-2 text-[11px] text-muted-foreground">
        {noPlatforms
          ? 'Activa al menos una plataforma para calcular el score.'
          : score.computed
            ? `Calculado con ${score.results} ${score.results === 1 ? 'resultado' : 'resultados'}.`
            : `Total de Mailpit con todas las plataformas · ${check.Total.Tests} tests · ${check.Total.Nodes} nodos.`}
      </p>

      <PlatformSwitches
        options={options}
        disabled={disabledPlatforms}
        onToggle={togglePlatform}
      />

      <section aria-labelledby="html-warnings-heading" className="mt-4">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-1.5">
          <h3
            id="html-warnings-heading"
            className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground"
          >
            Warnings ({check.Warnings.length})
          </h3>
          {check.Warnings.length === 0 ? (
            <StatusBadge tone="success" icon="check">
              PASS
            </StatusBadge>
          ) : null}
        </div>

        {check.Warnings.length === 0 ? (
          <p className="py-3 text-xs text-muted-foreground">
            No hay propiedades sin soporte en las plataformas probadas.
          </p>
        ) : (
          check.Warnings.map((warning, index) => (
            <WarningRow
              key={`${warning.Slug}-${index}`}
              warning={warning}
              activePlatforms={activePlatforms}
            />
          ))
        )}
      </section>
    </div>
  )
}

export function HtmlCheckPanel({
  messageId,
  hasHtml,
  loading,
}: HtmlCheckPanelProps) {
  const query = useHtmlCheck(messageId, hasHtml)

  if (loading && !hasHtml) {
    return <CheckRunning label="Cargando el contenido del mensaje…" />
  }

  if (!hasHtml) {
    return (
      <SkippedCheck reason="El mensaje no contiene una parte HTML. Mailpit solo puede comprobar compatibilidad sobre contenido HTML." />
    )
  }

  if (query.isPending) {
    return (
      <CheckRunning
        label="Calculando compatibilidad HTML…"
        description="Mailpit compara el contenido con los tests de caniemail."
      />
    )
  }

  if (query.isError && !query.data) {
    return (
      <ErrorState
        title="No se pudo calcular el HTML"
        message={describeMailpitError(query.error, 'message')}
        onRetry={() => void query.refetch()}
      />
    )
  }

  if (!query.data) return null

  return (
    <HtmlCheckReport
      check={query.data}
      refreshing={query.isFetching}
      error={query.error ? describeMailpitError(query.error, 'message') : null}
      onRecalculate={() => void query.refetch()}
      onRetry={() => void query.refetch()}
    />
  )
}
