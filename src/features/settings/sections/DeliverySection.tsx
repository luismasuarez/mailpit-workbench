import { ExternalLink, Info } from 'lucide-react'
import { useI18n } from '@/app/i18n-context'
import { CodeBlock } from '@/components/CodeBlock'
import { useWebUi } from '@/features/instance/queries'
import { DefinitionList } from '../components/DefinitionList'
import { SettingsSection } from '../components/SettingsSection'
import { MAILPIT_DOCS_URL } from '../links'

const RELAY_COMMANDS = [
  {
    id: 'binary',
    code: 'mailpit --smtp-relay-config ./relay.yaml',
  },
  {
    id: 'docker',
    code: 'docker run --rm -p 1025:1025 -p 8025:8025 -v "$PWD/relay.yaml:/relay.yaml" axllent/mailpit --smtp-relay-config /relay.yaml',
  },
] as const

export function DeliverySection() {
  const { t } = useI18n()
  const webuiQuery = useWebUi()
  const relay = webuiQuery.isSuccess ? webuiQuery.data.MessageRelay : null
  const relayEnabled = relay?.Enabled === true
  const relayValuesAvailable = relay !== null
  const relayCommands = RELAY_COMMANDS.map((command) => ({
    ...command,
    label: command.id === 'binary' ? t('common.binary') : t('common.docker'),
  }))

  return (
    <SettingsSection
      title={t('settings.section.delivery')}
      description={t('settings.delivery.description')}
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
            {t('settings.delivery.error')}
          </span>
        </div>
      ) : webuiQuery.isPending ? (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          {t('settings.delivery.loading')}
        </p>
      ) : relay && !relayEnabled ? (
        <div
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
          <div className="min-w-0 flex-1">
            <div role="status">
              <p className="text-sm font-medium">
                {t('settings.delivery.relayNotConfigured')}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t('settings.delivery.relayNotConfiguredDescription')}
              </p>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {t('settings.delivery.commandHint')}
            </p>
            <CodeBlock className="mt-1.5" variants={relayCommands} />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t('settings.delivery.commandNote')}
            </p>
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        <DefinitionList
          items={[
            {
              label: t('settings.delivery.smtpServer'),
              value: relay?.SMTPServer || '—',
              copyValue: relay?.SMTPServer || undefined,
            },
            {
              label: t('settings.delivery.returnPath'),
              value: relay?.ReturnPath || '—',
              copyValue: relay?.ReturnPath || undefined,
            },
            {
              label: t('settings.delivery.allowlist'),
              value: relay?.AllowedRecipients || '—',
              copyValue: relay?.AllowedRecipients || undefined,
            },
            {
              label: t('settings.delivery.blocklist'),
              value: relay?.BlockedRecipients || '—',
              copyValue: relay?.BlockedRecipients || undefined,
            },
            {
              label: t('settings.delivery.overrideFrom'),
              value: relay?.OverrideFrom || '—',
              copyValue: relay?.OverrideFrom || undefined,
            },
            {
              label: t('settings.delivery.preserveMessageIds'),
              value: relayValuesAvailable
                ? relay.PreserveMessageIDs
                  ? t('settings.delivery.yes')
                  : t('settings.delivery.no')
                : '—',
              copyValue: relayValuesAvailable
                ? relay.PreserveMessageIDs
                  ? t('settings.delivery.yes')
                  : t('settings.delivery.no')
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
          {t('settings.delivery.notPublished')}
        </h3>
        <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-muted-foreground">
          {t('settings.delivery.notPublishedDescription')}
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>{t('settings.delivery.notPublishedAuth')}</li>
          <li>{t('settings.delivery.notPublishedTls')}</li>
          <li>{t('settings.delivery.notPublishedSubjectPrefix')}</li>
          <li>{t('settings.delivery.notPublishedAutoRelay')}</li>
        </ul>
        <a
          href={MAILPIT_DOCS_URL}
          target="_blank"
          rel="noreferrer"
          title={t('settings.delivery.docsTitle')}
          className="mt-3 inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
        >
          {t('settings.delivery.docs')}
          <ExternalLink className="size-3.5" aria-hidden="true" />
          <span className="visually-hidden">{t('common.newTab')}</span>
        </a>
      </section>
    </SettingsSection>
  )
}
