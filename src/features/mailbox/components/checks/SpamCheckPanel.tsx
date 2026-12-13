import { RefreshCw } from 'lucide-react'
import type { SpamCheckKind } from '@/api/checks'
import { describeMailpitError } from '@/api/errors'
import { useI18n } from '@/app/i18n-context'
import { ErrorState } from '@/components/ErrorState'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useSpamCheck } from '../../hooks/useSpamCheck'
import {
  formatSpamScore,
  formatSpamValue,
  sortRulesByContribution,
  spamScale,
} from '../../lib/checks'
import { CheckRunning } from './CheckState'

export interface SpamCheckPanelProps {
  messageId: string
  kinds: SpamCheckKind[]
  kind: SpamCheckKind
  onKindChange: (kind: SpamCheckKind) => void
  enabled: boolean
}

const SERVICE_LABELS: Record<SpamCheckKind, string> = {
  spamassassin: 'SpamAssassin',
  rspamd: 'Rspamd',
}

export function SpamCheckPanel({
  messageId,
  kinds,
  kind,
  onKindChange,
  enabled,
}: SpamCheckPanelProps) {
  const { locale, t } = useI18n()
  const query = useSpamCheck(messageId, kind, enabled)
  const data = query.data
  const errorMessage = data?.Error.trim() ?? ''
  const httpError = query.error
    ? describeMailpitError(query.error, 'message', t)
    : null

  const score = data?.Score ?? 0
  const threshold = data?.Threshold ?? 0
  const scale = spamScale(score, threshold)
  const rules = sortRulesByContribution(data?.Rules ?? [])
  const action =
    data && 'Action' in data && typeof data.Action === 'string' ? data.Action : ''

  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-busy={query.isFetching}>
      {kinds.length > 1 ? (
        <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
          <Label htmlFor="spam-service" className="text-xs font-normal">
            {t('checks.spam.service')}
          </Label>
          <Select
            value={kind}
            onValueChange={(value) => onKindChange(value as SpamCheckKind)}
          >
            <SelectTrigger
              id="spam-service"
              size="sm"
              className="h-7 w-[160px] text-xs"
              aria-label={t('checks.spam.serviceAria')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {kinds.map((service) => (
                <SelectItem key={service} value={service}>
                  {SERVICE_LABELS[service]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <div className="shrink-0 border-b border-border px-3 py-2">
          <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-muted-foreground">
            {t('checks.spam.serviceNamed', { service: SERVICE_LABELS[kind] })}
          </span>
        </div>
      )}

      {query.isFetching && !data ? (
        <CheckRunning
          label={t('checks.spam.analyzing')}
          description={t('checks.spam.analyzingDescription')}
        />
      ) : httpError && !data ? (
        <ErrorState
          title={t('checks.spam.errorTitle')}
          message={httpError}
          onRetry={() => void query.refetch()}
        />
      ) : errorMessage && data ? (
        <div role="alert" className="p-4">
          <div className="flex items-center gap-2">
            <StatusBadge tone="warning" icon="warning">
              ERROR
            </StatusBadge>
            <span className="text-sm font-medium">
              {t('checks.spam.serviceErrorTitle')}
            </span>
          </div>
          <p className="mt-2 max-w-[62ch] text-sm">{errorMessage}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('checks.spam.serviceErrorDescription')}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void query.refetch()}
          >
            {t('common.retry')}
          </Button>
        </div>
      ) : data ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {httpError ? (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-1.5 text-xs"
            >
              <span className="min-w-0 truncate" title={httpError}>
                {t('checks.stale', { error: httpError })}
              </span>
              <Button variant="ghost" size="xs" onClick={() => void query.refetch()}>
                {t('common.retry')}
              </Button>
            </div>
          ) : null}

          <div className="p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
                  {t('checks.spam.score')}
                </p>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="wb-num text-[28px] leading-none font-semibold">
                    {formatSpamValue(score, locale)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t('checks.spam.threshold', {
                      value: formatSpamValue(threshold, locale),
                    })}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge
                  tone={data.IsSpam ? 'error' : 'success'}
                  icon={data.IsSpam ? 'x' : 'check'}
                >
                  {data.IsSpam ? 'SPAM' : 'PASS'}
                </StatusBadge>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={query.isFetching}
                  aria-busy={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  <RefreshCw className={query.isFetching ? 'animate-spin' : undefined} />
                  {t('checks.recalculate')}
                </Button>
              </div>
            </div>

            {action ? (
              <p className="mt-2 text-xs text-muted-foreground">
                {t('checks.spam.actionBefore')}{' '}
                <span className="font-mono text-[11px] text-foreground">{action}</span>
              </p>
            ) : null}

            <div
              role="img"
              aria-label={t('checks.spam.barLabel', {
                score: formatSpamValue(score, locale),
                threshold: formatSpamValue(threshold, locale),
              })}
              className="relative mt-3 h-2 w-full rounded-full bg-muted"
            >
              <span
                className="wb-score-segment absolute inset-y-0 left-0 rounded-full"
                style={{
                  width: `${scale.scorePercent}%`,
                  backgroundColor: data.IsSpam
                    ? 'var(--wb-error)'
                    : 'var(--wb-success)',
                }}
              />
              <span
                className="wb-score-marker absolute inset-y-[-3px] w-0.5 bg-foreground"
                style={{ left: `${scale.thresholdPercent}%` }}
                aria-hidden="true"
              />
            </div>
            <div className="mt-1 flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>0</span>
              <span>{formatSpamValue(scale.max, locale)}</span>
            </div>

            <section aria-labelledby="spam-rules-heading" className="mt-4">
              <h3
                id="spam-rules-heading"
                className="border-b border-border pb-1.5 font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground"
              >
                {t('checks.spam.rules', { count: rules.length })}
              </h3>

              {rules.length === 0 ? (
                <p className="py-3 text-xs text-muted-foreground">
                  {t('checks.spam.empty')}
                </p>
              ) : (
                <Table className="table-fixed">
                  <TableCaption className="sr-only">
                    {t('checks.spam.caption')}
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead
                        scope="col"
                        className="h-10 w-[180px] font-mono text-[10px] uppercase tracking-[0.12em]"
                      >
                        {t('checks.spam.rule')}
                      </TableHead>
                      <TableHead
                        scope="col"
                        className="h-10 w-[72px] text-right font-mono text-[10px] uppercase tracking-[0.12em]"
                      >
                        {t('checks.spam.points')}
                      </TableHead>
                      <TableHead
                        scope="col"
                        className="h-10 font-mono text-[10px] uppercase tracking-[0.12em]"
                      >
                        {t('checks.spam.description')}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rules.map((rule, index) => (
                      <TableRow key={`${rule.Name}-${index}`} className="h-10">
                        <TableCell className="h-10 max-w-0 truncate font-mono text-[11px]">
                          <span title={rule.Name}>{rule.Name || '—'}</span>
                        </TableCell>
                        <TableCell className="wb-num h-10 text-right font-mono text-[11px] tabular-nums">
                          {formatSpamScore(rule.Score, locale)}
                        </TableCell>
                        <TableCell className="h-10 whitespace-normal text-xs text-muted-foreground">
                          {rule.Description || '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </div>
  )
}
