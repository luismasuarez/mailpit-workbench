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
import { ErrorState } from '@/components/ErrorState'
import { StatusBadge, type StatusIcon, type StatusTone } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { useInfo, useWebUi } from '@/features/instance/queries'
import { formatDuration, formatSize } from '@/lib/format'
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
  { label: string; tone: StatusTone; icon: StatusIcon }
> = {
  available: { label: 'Disponible', tone: 'success', icon: 'check' },
  unavailable: { label: 'No disponible', tone: 'neutral', icon: 'minus' },
  'not-configured': { label: 'No configurado', tone: 'warning', icon: 'warning' },
  unknown: { label: 'Desconocido', tone: 'neutral', icon: 'help' },
}

function capabilityRows(
  webui: MailpitWebUiConfig | undefined,
  unknownReason: string | null,
): CapabilityRow[] {
  const unknown = (): CapabilityRow[] =>
    [
      'Relay',
      'SpamAssassin',
      'Rspamd',
      'Chaos',
      'Duplicados ignorados',
      'Ocultar eliminar todo',
    ].map((label) => ({
      label,
      kind: 'unknown',
      reason: unknownReason ?? 'No se pudo leer la configuración de Mailpit.',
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
        ? 'Relay configurado en Mailpit.'
        : 'Se configura al arrancar Mailpit. Release no estará disponible.',
    },
    {
      label: 'SpamAssassin',
      kind: spamAssassin ? 'available' : 'unavailable',
      reason: spamAssassin
        ? 'SpamAssassin habilitado en Mailpit.'
        : 'No habilitado en Mailpit; Checks › Spam no se ofrece.',
    },
    {
      label: 'Rspamd',
      kind: rspamd ? 'available' : 'unavailable',
      reason: rspamd
        ? 'Rspamd habilitado en Mailpit.'
        : 'No habilitado en Mailpit; Checks › Spam no se ofrece.',
    },
    {
      label: 'Chaos',
      kind: chaos ? 'available' : 'unavailable',
      reason: chaos
        ? 'Chaos habilitado en Mailpit.'
        : 'Chaos no está habilitado en el arranque de Mailpit.',
    },
    {
      label: 'Duplicados ignorados',
      kind: duplicates ? 'available' : 'not-configured',
      reason: duplicates
        ? 'Mailpit ignora mensajes con IDs duplicados.'
        : 'Los mensajes con IDs duplicados se almacenan.',
    },
    {
      label: 'Ocultar eliminar todo',
      kind: hideDeleteAll ? 'available' : 'not-configured',
      reason: hideDeleteAll
        ? 'La acción global Eliminar todo está oculta.'
        : 'La acción global Eliminar todo está disponible.',
    },
  ]
}

function count(value: number): string {
  return value.toLocaleString('es')
}

export function MailpitSection() {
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
    ? 'Sin conexión'
    : infoQuery.isSuccess
      ? 'Conectado'
      : 'Conectando…'
  const connectionIcon: StatusIcon =
    connectionKind === 'error' ? 'x' : connectionKind === 'success' ? 'check' : 'help'

  const webuiUnknownReason = webuiQuery.isError
    ? 'No se pudo leer la configuración de Mailpit.'
    : webuiQuery.isPending
      ? 'Leyendo la configuración de Mailpit…'
      : null
  const capabilities = capabilityRows(webui, webuiUnknownReason)
  const updateAvailable =
    info && info.LatestVersion && info.LatestVersion !== info.Version

  const label = webuiQuery.isSuccess ? webui?.Label || '—' : '—'

  return (
    <SettingsSection
      title="Mailpit"
      description="Estado, runtime y capacidades de la instancia configurada."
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
          Actualizar
        </Button>
        <Button asChild variant="outline" size="sm">
          <a
            href={MAILPIT_UI_URL}
            target="_blank"
            rel="noreferrer"
            title="Abrir Mailpit en una nueva pestaña"
          >
            Abrir Mailpit
            <ExternalLink className="size-3.5" />
            <span className="visually-hidden"> (abre en una nueva pestaña)</span>
          </a>
        </Button>
        <Button asChild variant="outline" size="sm">
          <a
            href={MAILPIT_DOCS_URL}
            target="_blank"
            rel="noreferrer"
            title="Abrir la documentación de Mailpit en una nueva pestaña"
          >
            Documentación
            <ExternalLink className="size-3.5" />
            <span className="visually-hidden"> (abre en una nueva pestaña)</span>
          </a>
        </Button>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {isRefreshing ? 'Actualizando…' : ''}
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
            No se pudo actualizar. Datos de hace {formatDuration(ageSeconds)}.
          </span>
          <Button
            type="button"
            variant="link"
            size="xs"
            className="h-auto p-0 text-current"
            onClick={() => void refresh()}
          >
            Reintentar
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
            Actualización disponible: Mailpit {info.LatestVersion}.
          </span>
        </div>
      ) : null}

      {!info && infoQuery.isError ? (
        <ErrorState
          className="min-h-[220px]"
          title="No se pudo cargar Mailpit"
          message={describeMailpitError(infoQuery.error)}
          onRetry={() => void refresh()}
        />
      ) : !info ? (
        <p className="py-6 text-sm text-muted-foreground" role="status">
          Cargando datos de Mailpit…
        </p>
      ) : (
        <div className="space-y-6 pt-4">
          <section aria-labelledby="settings-mailpit-connection">
            <h3
              id="settings-mailpit-connection"
              className="text-sm font-semibold"
            >
              Conexión
            </h3>
            <div className="mt-2">
              <DefinitionList
                items={[
                  {
                    label: 'Estado',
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
                  { label: 'Versión', value: info.Version || '—' },
                  {
                    label: 'Última versión',
                    value: info.LatestVersion || '—',
                  },
                  { label: 'Label', value: label },
                  { label: 'Ruta de base', value: info.Database || '—' },
                  { label: 'Tamaño de base', value: formatSize(info.DatabaseSize) },
                  { label: 'Mensajes', value: count(info.Messages) },
                  { label: 'No leídos', value: count(info.Unread) },
                  {
                    label: 'Tags',
                    value: count(Object.keys(info.Tags).length),
                  },
                ]}
              />
            </div>
          </section>

          <section aria-labelledby="settings-mailpit-runtime">
            <h3 id="settings-mailpit-runtime" className="text-sm font-semibold">
              Runtime
            </h3>
            <div className="mt-2">
              <DefinitionList
                items={[
                  {
                    label: 'Tiempo activo',
                    value: formatDuration(info.RuntimeStats.Uptime),
                  },
                  {
                    label: 'Memoria',
                    value: formatSize(info.RuntimeStats.Memory),
                  },
                  {
                    label: 'Mensajes eliminados',
                    value: count(info.RuntimeStats.MessagesDeleted),
                  },
                  {
                    label: 'SMTP aceptados',
                    value: `${count(info.RuntimeStats.SMTPAccepted)} · ${formatSize(
                      info.RuntimeStats.SMTPAcceptedSize,
                    )}`,
                  },
                  {
                    label: 'SMTP rechazados',
                    value: count(info.RuntimeStats.SMTPRejected),
                  },
                  {
                    label: 'SMTP ignorados',
                    value: count(info.RuntimeStats.SMTPIgnored),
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
              Capacidades
            </h3>
            <div className="mt-2 border-t border-border-soft">
              {capabilities.map((row) => {
                const status = STATUS_BY_KIND[row.kind]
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
