import { ExternalLink, Info } from 'lucide-react'
import { useWebUi } from '@/features/instance/queries'
import { DefinitionList } from '../components/DefinitionList'
import { SettingsSection } from '../components/SettingsSection'
import { MAILPIT_DOCS_URL } from '../links'

export function DeliverySection() {
  const webuiQuery = useWebUi()
  const relay = webuiQuery.isSuccess ? webuiQuery.data.MessageRelay : null
  const relayEnabled = relay?.Enabled === true
  const relayValuesAvailable = relay !== null

  return (
    <SettingsSection
      title="Entrega"
      description="Configuración efectiva del relay y límites de la instancia."
      provenance="mailpit-readonly"
    >
      {webuiQuery.isError ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-md border px-3 py-2 text-xs"
          style={{
            color: 'var(--wb-text-muted)',
            borderColor: 'var(--wb-border-soft)',
            backgroundColor: 'var(--wb-surface-raised)',
          }}
        >
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="font-sans">
            No se pudo leer la configuración de entrega. Los valores aparecen
            como no disponibles.
          </span>
        </div>
      ) : webuiQuery.isPending ? (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          Leyendo configuración de entrega…
        </p>
      ) : relay && !relayEnabled ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-md border px-3 py-2"
          style={{
            borderColor: 'var(--wb-border-soft)',
            backgroundColor: 'var(--wb-surface-raised)',
          }}
        >
          <Info
            className="mt-0.5 size-4 shrink-0"
            style={{ color: 'var(--wb-info)' }}
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-medium">Relay no configurado</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Se configura al arrancar Mailpit. Release no estará disponible en
              esta instancia.
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        <DefinitionList
          items={[
            {
              label: 'Servidor SMTP',
              value: relay?.SMTPServer || '—',
              copyValue: relay?.SMTPServer || undefined,
            },
            {
              label: 'Return-Path',
              value: relay?.ReturnPath || '—',
              copyValue: relay?.ReturnPath || undefined,
            },
            {
              label: 'Allowlist',
              value: relay?.AllowedRecipients || '—',
              copyValue: relay?.AllowedRecipients || undefined,
            },
            {
              label: 'Blocklist',
              value: relay?.BlockedRecipients || '—',
              copyValue: relay?.BlockedRecipients || undefined,
            },
            {
              label: 'Override From',
              value: relay?.OverrideFrom || '—',
              copyValue: relay?.OverrideFrom || undefined,
            },
            {
              label: 'Preserve Message IDs',
              value: relayValuesAvailable
                ? relay.PreserveMessageIDs
                  ? 'Sí'
                  : 'No'
                : '—',
              copyValue: relayValuesAvailable
                ? relay.PreserveMessageIDs
                  ? 'Sí'
                  : 'No'
                : undefined,
            },
          ]}
        />
      </div>

      <section
        aria-labelledby="settings-delivery-not-published"
        className="mt-6 border-t border-border-soft pt-4"
      >
        <h3
          id="settings-delivery-not-published"
          className="text-sm font-semibold"
        >
          Qué no se publica
        </h3>
        <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-muted-foreground">
          Mailpit no publica estos valores en la API de configuración; el
          workbench no puede verificarlos ni cambiarlos.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Autenticación SMTP</li>
          <li>STARTTLS / TLS</li>
          <li>Subject prefix</li>
          <li>Auto-relay</li>
        </ul>
        <a
          href={MAILPIT_DOCS_URL}
          target="_blank"
          rel="noreferrer"
          title="Abrir la documentación de Mailpit en una nueva pestaña"
          className="mt-3 inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
        >
          Documentación de Mailpit
          <ExternalLink className="size-3.5" aria-hidden="true" />
          <span className="visually-hidden"> (abre en una nueva pestaña)</span>
        </a>
      </section>
    </SettingsSection>
  )
}
