import { useId, useMemo, useState } from 'react'
import { ChevronDown, ExternalLink, RefreshCw } from 'lucide-react'
import { describeMailpitError } from '@/api/errors'
import type {
  MailpitHtmlCheck,
  MailpitHtmlCheckResult,
  MailpitHtmlCheckWarning,
} from '@/api/types'
import { useI18n } from '@/app/i18n-context'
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
import type { Locale } from '@/lib/i18n/locale'
import type { Translate, TranslatePlural } from '@/lib/i18n/translate'
import { CheckRunning, SkippedCheck } from './CheckState'
import './checks.css'

export interface HtmlCheckPanelProps {
  messageId: string
  hasHtml: boolean
  loading: boolean
}

function supportBadge(
  support: string,
  t: Translate,
): {
  tone: StatusTone
  icon: StatusIcon
  label: string
} {
  switch (support.toLowerCase()) {
    case 'yes':
      return { tone: 'success', icon: 'check', label: t('checks.html.support.yes') }
    case 'partial':
      return {
        tone: 'warning',
        icon: 'warning',
        label: t('checks.html.support.partial'),
      }
    case 'no':
      return { tone: 'error', icon: 'x', label: t('checks.html.support.no') }
    default:
      return {
        tone: 'neutral',
        icon: 'help',
        label: support || t('checks.html.support.unknown'),
      }
  }
}

function ScoreBar({
  score,
  locale,
  t,
}: {
  score: HtmlScoreBreakdown
  locale: Locale
  t: Translate
}) {
  const label = t('checks.html.scoreBar', {
    supported: formatPercent(score.supported, locale),
    partial: formatPercent(score.partial, locale),
    unsupported: formatPercent(score.unsupported, locale),
  })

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

function ScoreLegend({
  score,
  locale,
  t,
}: {
  score: HtmlScoreBreakdown
  locale: Locale
  t: Translate
}) {
  return (
    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-[var(--wb-success)]" aria-hidden="true" />
        {t('checks.html.support.yes')}
        <span className="wb-num font-mono text-[11px] text-foreground">
          {formatPercent(score.supported, locale)}
        </span>
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-[var(--wb-warning)]" aria-hidden="true" />
        {t('checks.html.support.partial')}
        <span className="wb-num font-mono text-[11px] text-foreground">
          {formatPercent(score.partial, locale)}
        </span>
      </li>
      <li className="flex items-center gap-1.5">
        <span className="size-2 rounded-sm bg-[var(--wb-error)]" aria-hidden="true" />
        {t('checks.html.support.no')}
        <span className="wb-num font-mono text-[11px] text-foreground">
          {formatPercent(score.unsupported, locale)}
        </span>
      </li>
    </ul>
  )
}

function PlatformSwitches({
  options,
  disabled,
  onToggle,
  t,
}: {
  options: PlatformOption[]
  disabled: ReadonlySet<string>
  onToggle: (key: string, active: boolean) => void
  t: Translate
}) {
  const prefix = useId()

  return (
    <fieldset className="mt-4 border-t border-border-soft pt-3">
      <legend className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
        {t('checks.html.platforms')}
      </legend>
      <p className="mt-1 text-[11px] text-muted-foreground">
        {t('checks.html.platformsDescription')}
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
                aria-label={t('checks.html.platformSwitch', {
                  platform: option.label,
                })}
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
  locale,
  t,
}: {
  result: MailpitHtmlCheckResult
  warning: MailpitHtmlCheckWarning
  locale: Locale
  t: Translate
}) {
  const badge = supportBadge(result.Support, t)
  const note = warning.NotesByNumber[result.NoteNumber] ?? ''
  const platform =
    platformOptions({ [result.Platform]: [] }, locale)[0]?.label ??
    result.Platform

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
        {result.NoteNumber
          ? t('checks.html.noteNumber', { n: result.NoteNumber })
          : '—'}
      </TableCell>
    </TableRow>
  )
}

function WarningRow({
  warning,
  activePlatforms,
  locale,
  t,
}: {
  warning: MailpitHtmlCheckWarning
  activePlatforms: ReadonlySet<string>
  locale: Locale
  t: Translate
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
              {t('checks.html.warningSupported', {
                percent: formatPercent(warning.Score.Supported, locale),
              })}
            </span>
          </button>
        </CollapsibleTrigger>
        {warning.URL ? (
          <a
            href={warning.URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-0.5 px-1 text-[10px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            title={t('checks.html.openCaniemail')}
          >
            caniemail
            <ExternalLink className="size-3" aria-hidden="true" />
            <span className="visually-hidden">
              {' '}
              {t('checks.html.newTab')}
            </span>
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
              {t('checks.html.noResults')}
            </p>
          ) : (
            <Table className="table-fixed">
              <TableCaption className="sr-only">
                {t('checks.html.caption', {
                  title: warning.Title || warning.Slug,
                })}
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col" className="h-9 w-[160px] font-mono text-[10px] uppercase tracking-[0.12em]">
                    {t('checks.html.platform')}
                  </TableHead>
                  <TableHead scope="col" className="h-9 font-mono text-[10px] uppercase tracking-[0.12em]">
                    {t('checks.html.client')}
                  </TableHead>
                  <TableHead scope="col" className="h-9 w-[118px] font-mono text-[10px] uppercase tracking-[0.12em]">
                    {t('checks.html.support')}
                  </TableHead>
                  <TableHead scope="col" className="h-9 w-[70px] font-mono text-[10px] uppercase tracking-[0.12em]">
                    {t('checks.html.note')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {results.map((result, index) => (
                  <ResultRow
                    key={`${result.Platform}-${result.Family}-${result.Version}-${index}`}
                    result={result}
                    warning={warning}
                    locale={locale}
                    t={t}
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
  locale,
  t,
  plural,
}: {
  check: MailpitHtmlCheck
  refreshing: boolean
  error: string | null
  onRecalculate: () => void
  onRetry: () => void
  locale: Locale
  t: Translate
  plural: TranslatePlural
}) {
  const options = useMemo(
    () => platformOptions(check.Platforms, locale),
    [check.Platforms, locale],
  )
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
            {t('checks.html.recalculateError', { error })}
          </span>
          <Button variant="ghost" size="xs" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        </div>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
            {t('checks.html.compatibility')}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="wb-num text-[28px] leading-none font-semibold">
              {formatPercent(noPlatforms ? 0 : score.supported, locale)}
            </span>
            <span className="text-xs text-muted-foreground">
              {t('checks.html.supported')}
            </span>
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
          {t('checks.recalculate')}
        </Button>
      </div>

      <div className="mt-3">
        <ScoreBar score={score} locale={locale} t={t} />
        <ScoreLegend score={score} locale={locale} t={t} />
      </div>

      <p className="mt-2 text-[11px] text-muted-foreground">
        {noPlatforms
          ? t('checks.html.noPlatforms')
          : score.computed
            ? plural('checks.html.computed', score.results)
            : t('checks.html.total', {
                tests: plural('checks.html.tests', check.Total.Tests),
                nodes: plural('checks.html.nodes', check.Total.Nodes),
              })}
      </p>

      <PlatformSwitches
        options={options}
        disabled={disabledPlatforms}
        onToggle={togglePlatform}
        t={t}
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
            {t('checks.html.empty')}
          </p>
        ) : (
          check.Warnings.map((warning, index) => (
            <WarningRow
              key={`${warning.Slug}-${index}`}
              warning={warning}
              activePlatforms={activePlatforms}
              locale={locale}
              t={t}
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
  const { locale, t, plural } = useI18n()
  const query = useHtmlCheck(messageId, hasHtml)

  if (loading && !hasHtml) {
    return <CheckRunning label={t('checks.loadingContent')} />
  }

  if (!hasHtml) {
    return <SkippedCheck reason={t('checks.html.skipNoHtml')} />
  }

  if (query.isPending) {
    return (
      <CheckRunning
        label={t('checks.html.computing')}
        description={t('checks.html.computingDescription')}
      />
    )
  }

  if (query.isError && !query.data) {
    return (
      <ErrorState
        title={t('checks.html.errorTitle')}
        message={describeMailpitError(query.error, 'message', t)}
        onRetry={() => void query.refetch()}
      />
    )
  }

  if (!query.data) return null

  return (
    <HtmlCheckReport
      check={query.data}
      refreshing={query.isFetching}
      error={query.error ? describeMailpitError(query.error, 'message', t) : null}
      onRecalculate={() => void query.refetch()}
      onRetry={() => void query.refetch()}
      locale={locale}
      t={t}
      plural={plural}
    />
  )
}
