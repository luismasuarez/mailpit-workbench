import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  ExternalLink,
  Info,
  RefreshCw,
} from 'lucide-react'
import { describeMailpitError } from '@/api/errors'
import { keys } from '@/api/keys'
import { MAILPIT_UI_URL } from '@/api/urls'
import type { MailpitWebUiConfig } from '@/api/types'
import { useI18n } from '@/app/i18n-context'
import { ErrorState } from '@/components/ErrorState'
import { StatusBadge, type StatusIcon, type StatusTone } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { useInfo, useWebUi } from '@/features/instance/queries'
import { formatDuration, formatSize } from '@/lib/format'
import type { Locale } from '@/lib/i18n/locale'
import type { MessageKey, Translate } from '@/lib/i18n/translate'
import { DefinitionList } from '../components/DefinitionList'
import { SettingsSection } from '../components/SettingsSection'
import { MAILPIT_DOCS_URL } from '../links'

type CapabilityKind = 'available' | 'unavailable' | 'not-configured' | 'unknown'

interface CapabilityRow {
  label: string
  kind: CapabilityKind
  reason: string
}

const STATUS_BY_KIND: Record<
  CapabilityKind,
  { labelKey: MessageKey; tone: StatusTone; icon: StatusIcon }
> = {
  available: {
    labelKey: 'settings.mailpit.status.available',
    tone: 'success',
    icon: 'check',
  },
  unavailable: {
    labelKey: 'settings.mailpit.status.unavailable',
    tone: 'neutral',
    icon: 'minus',
  },
  'not-configured': {
    labelKey: 'settings.mailpit.status.notConfigured',
    tone: 'warning',
    icon: 'warning',
  },
  unknown: {
    labelKey: 'settings.mailpit.status.unknown',
    tone: 'neutral',
    icon: 'help',
  },
}

function statusFor(
  kind: CapabilityKind,
  t: Translate,
): { label: string; tone: StatusTone; icon: StatusIcon } {
  const status = STATUS_BY_KIND[kind]
  return { label: t(status.labelKey), tone: status.tone, icon: status.icon }
}

function capabilityRows(
  webui: MailpitWebUiConfig | undefined,
  unknownReason: string | null,
  t: Translate,
): CapabilityRow[] {
  const unknown = (): CapabilityRow[] =>
    [
      'Relay',
      'SpamAssassin',
      'Rspamd',
      'Chaos',
      t('settings.mailpit.capability.duplicates'),
      t('settings.mailpit.capability.hideDeleteAll'),
    ].map((label) => ({
      label,
      kind: 'unknown',
      reason: unknownReason ?? t('settings.mailpit.reason.unknown'),
    }))

  if (!webui || unknownReason) return unknown()

  const relay = webui.MessageRelay.Enabled
  const spamAssassin = webui.SpamAssassin
  const rspamd = webui.Rspamd
  const chaos = webui.ChaosEnabled
  const duplicates = webui.DuplicatesIgnored
  const hideDeleteAll = webui.HideDeleteAllButton

  return [
    {
      label: 'Relay',
      kind: relay ? 'available' : 'not-configured',
      reason: relay
        ? t('settings.mailpit.reason.relayOn')
        : t('settings.mailpit.reason.relayOff'),
    },
    {
      label: 'SpamAssassin',
      kind: spamAssassin ? 'available' : 'unavailable',
      reason: spamAssassin
        ? t('settings.mailpit.reason.spamAssassinOn')
        : t('settings.mailpit.reason.spamOff'),
    },
    {
      label: 'Rspamd',
      kind: rspamd ? 'available' : 'unavailable',
      reason: rspamd
        ? t('settings.mailpit.reason.rspamdOn')
        : t('settings.mailpit.reason.spamOff'),
    },
    {
      label: 'Chaos',
      kind: chaos ? 'available' : 'unavailable',
      reason: chaos
        ? t('settings.mailpit.reason.chaosOn')
        : t('settings.mailpit.reason.chaosOff'),
    },
    {
      label: t('settings.mailpit.capability.duplicates'),
      kind: duplicates ? 'available' : 'not-configured',
      reason: duplicates
        ? t('settings.mailpit.reason.duplicatesOn')
        : t('settings.mailpit.reason.duplicatesOff'),
    },
    {
      label: t('settings.mailpit.capability.hideDeleteAll'),
      kind: hideDeleteAll ? 'available' : 'not-configured',
      reason: hideDeleteAll
        ? t('settings.mailpit.reason.hideDeleteAllOn')
        : t('settings.mailpit.reason.hideDeleteAllOff'),
    },
  ]
}

function count(value: number, locale: Locale): string {
  return value.toLocaleString(locale)
}

export function MailpitSection() {
  const { t, locale } = useI18n()
  const infoQuery = useInfo()
  const webuiQuery = useWebUi()
  const queryClient = useQueryClient()
  const [refreshing, setRefreshing] = useState(false)

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.info }),
        queryClient.invalidateQueries({ queryKey: keys.webui }),
      ])
    } finally {
      setRefreshing(false)
    }
  }, [queryClient])

  const info = infoQuery.data
  const webui = webuiQuery.data
  const isRefreshing =
    refreshing || infoQuery.isFetching || webuiQuery.isFetching
  const hasStaleData = Boolean(info && infoQuery.isError)
  const [ageSeconds, setAgeSeconds] = useState(0)

  useEffect(() => {
    if (!hasStaleData) return

    const updateAge = () => {
      setAgeSeconds(
        Math.max(
          0,
          Math.round((Date.now() - infoQuery.dataUpdatedAt) / 1000),
        ),
      )
    }

    updateAge()
    const timer = window.setInterval(updateAge, 30_000)
    return () => window.clearInterval(timer)
  }, [hasStaleData, infoQuery.dataUpdatedAt])

  const connectionKind = infoQuery.isError
    ? 'error'
    : infoQuery.isSuccess
      ? 'success'
      : 'neutral'
  const connectionLabel = infoQuery.isError
    ? t('settings.connection.disconnected')
    : infoQuery.isSuccess
      ? t('settings.connection.connected')
      : t('settings.connection.connecting')
  const connectionIcon: StatusIcon =
    connectionKind === 'error' ? 'x' : connectionKind === 'success' ? 'check' : 'help'

  const webuiUnknownReason = webuiQuery.isError
    ? t('settings.mailpit.reason.unknown')
    : webuiQuery.isPending
      ? t('settings.mailpit.reason.reading')
      : null
  const capabilities = capabilityRows(webui, webuiUnknownReason, t)
  const updateAvailable =
    info && info.LatestVersion && info.LatestVersion !== info.Version

  const label = webuiQuery.isSuccess ? webui?.Label || '—' : '—'

  return (
    <SettingsSection
      title={t('settings.section.mailpit')}
      description={t('settings.mailpit.description')}
      provenance="mailpit-readonly"
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-border-soft py-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isRefreshing}
          onClick={() => void refresh()}
        >
          <RefreshCw className={isRefreshing ? 'animate-spin' : undefined} />
          {t('settings.mailpit.refresh')}
        </Button>
        <Button asChild variant="outline" size="sm">
          <a
            href={MAILPIT_UI_URL}
            target="_blank"
            rel="noreferrer"
            title={t('settings.mailpit.openTitle')}
          >
            {t('settings.mailpit.open')}
            <ExternalLink className="size-3.5" />
            <span className="visually-hidden">{t('common.newTab')}</span>
          </a>
        </Button>
        <Button asChild variant="outline" size="sm">
          <a
            href={MAILPIT_DOCS_URL}
            target="_blank"
            rel="noreferrer"
            title={t('settings.mailpit.docsTitle')}
          >
            {t('settings.mailpit.docs')}
            <ExternalLink className="size-3.5" />
            <span className="visually-hidden">{t('common.newTab')}</span>
          </a>
        </Button>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {isRefreshing ? t('settings.mailpit.refreshing') : ''}
        </span>
      </div>

      {hasStaleData ? (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-start gap-2 rounded-md border px-3 py-2 text-xs"
          style={{
            color: 'var(--wb-warning)',
            borderColor:
              'color-mix(in srgb, var(--wb-warning) 32%, transparent)',
            backgroundColor:
              'color-mix(in srgb, var(--wb-warning) 10%, transparent)',
          }}
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="font-sans">
            {t('settings.mailpit.stale', {
              age: formatDuration(ageSeconds),
            })}
          </span>
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0 text-current"
            onClick={() => void refresh()}
          >
            {t('common.retry')}
          </Button>
        </div>
      ) : null}

      {updateAvailable ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-md border px-3 py-2 text-xs"
          style={{
            color: 'var(--wb-info)',
            borderColor: 'color-mix(in srgb, var(--wb-info) 32%, transparent)',
            backgroundColor: 'color-mix(in srgb, var(--wb-info) 10%, transparent)',
          }}
        >
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="font-sans">
            {t('settings.mailpit.updateAvailable', {
              version: info.LatestVersion,
            })}
          </span>
        </div>
      ) : null}

      {!info && infoQuery.isError ? (
        <ErrorState
          className="min-h-[220px]"
          title={t('settings.mailpit.errorTitle')}
          message={describeMailpitError(infoQuery.error, undefined, t)}
          onRetry={() => void refresh()}
        />
      ) : !info ? (
        <p className="py-6 text-sm text-muted-foreground" role="status">
          {t('settings.mailpit.loading')}
        </p>
      ) : (
        <div className="space-y-6 pt-4">
          <section aria-labelledby="settings-mailpit-connection">
            <h3
              id="settings-mailpit-connection"
              className="text-sm font-semibold"
            >
              {t('settings.mailpit.connection')}
            </h3>
            <div className="mt-2">
              <DefinitionList
                items={[
                  {
                    label: t('settings.mailpit.label.status'),
                    value: (
                      <span aria-live="polite">
                        <StatusBadge
                          tone={connectionKind}
                          icon={connectionIcon}
                        >
                          {connectionLabel}
                        </StatusBadge>
                      </span>
                    ),
                  },
                  {
                    label: t('settings.mailpit.label.version'),
                    value: info.Version || '—',
                  },
                  {
                    label: t('settings.mailpit.label.latestVersion'),
                    value: info.LatestVersion || '—',
                  },
                  {
                    label: t('settings.mailpit.label.label'),
                    value: label,
                  },
                  {
                    label: t('settings.mailpit.label.database'),
                    value: info.Database || '—',
                  },
                  {
                    label: t('settings.mailpit.label.databaseSize'),
                    value: formatSize(info.DatabaseSize),
                  },
                  {
                    label: t('settings.mailpit.label.messages'),
                    value: count(info.Messages, locale),
                  },
                  {
                    label: t('settings.mailpit.label.unread'),
                    value: count(info.Unread, locale),
                  },
                  {
                    label: t('settings.mailpit.label.tags'),
                    value: count(Object.keys(info.Tags).length, locale),
                  },
                ]}
              />
            </div>
          </section>

          <section aria-labelledby="settings-mailpit-runtime">
            <h3 id="settings-mailpit-runtime" className="text-sm font-semibold">
              {t('settings.mailpit.runtime')}
            </h3>
            <div className="mt-2">
              <DefinitionList
                items={[
                  {
                    label: t('settings.mailpit.label.uptime'),
                    value: formatDuration(info.RuntimeStats.Uptime),
                  },
                  {
                    label: t('settings.mailpit.label.memory'),
                    value: formatSize(info.RuntimeStats.Memory),
                  },
                  {
                    label: t('settings.mailpit.label.messagesDeleted'),
                    value: count(info.RuntimeStats.MessagesDeleted, locale),
                  },
                  {
                    label: t('settings.mailpit.label.smtpAccepted'),
                    value: `${count(info.RuntimeStats.SMTPAccepted, locale)} · ${formatSize(
                      info.RuntimeStats.SMTPAcceptedSize,
                    )}`,
                  },
                  {
                    label: t('settings.mailpit.label.smtpRejected'),
                    value: count(info.RuntimeStats.SMTPRejected, locale),
                  },
                  {
                    label: t('settings.mailpit.label.smtpIgnored'),
                    value: count(info.RuntimeStats.SMTPIgnored, locale),
                  },
                ]}
              />
            </div>
          </section>

          <section aria-labelledby="settings-mailpit-capabilities">
            <h3
              id="settings-mailpit-capabilities"
              className="text-sm font-semibold"
            >
              {t('settings.mailpit.capabilities')}
            </h3>
            <div className="mt-2 border-t border-border-soft">
              {capabilities.map((row) => {
                const status = statusFor(row.kind, t)
                return (
                  <div
                    key={row.label}
                    role="group"
                    aria-label={row.label}
                    className="border-b border-border-soft py-3 last:border-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">{row.label}</span>
                      <StatusBadge tone={status.tone} icon={status.icon}>
                        {status.label}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {row.reason}
                    </p>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      )}
    </SettingsSection>
  )
}
