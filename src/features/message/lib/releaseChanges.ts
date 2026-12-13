import type { Translate } from '@/lib/i18n/translate'

export interface ReleaseChangeConfig {
  preserveMessageIDs: boolean
  returnPath: string
  overrideFrom: string
}

export interface ReleaseRelayConfig extends ReleaseChangeConfig {
  relayEnabled: boolean
  smtpServer: string
  allowedRecipients: string
  blockedRecipients: string
}

export interface ReleaseChange {
  label: string
  detail: string
}

/**
 * Derives the visible consequences of Mailpit release from the effective
 * relay configuration. Mailpit always rewrites `Date` and drops `Bcc`; the
 * remaining headers depend on `Preserve Message IDs`, `Return-Path` and
 * `Override From`.
 */
export function describeReleaseChanges(
  config: ReleaseChangeConfig,
  t: Translate,
): ReleaseChange[] {
  const changes: ReleaseChange[] = [
    {
      label: 'Date',
      detail: t('message.release.change.date'),
    },
    {
      label: 'Bcc',
      detail: t('message.release.change.bcc'),
    },
    {
      label: 'Message-ID',
      detail: config.preserveMessageIDs
        ? t('message.release.change.messageIdPreserved')
        : t('message.release.change.messageIdRewritten'),
    },
  ]

  const returnPath = config.returnPath.trim()
  if (returnPath) {
    changes.push({
      label: 'Return-Path',
      detail: t('message.release.change.returnPath', { value: returnPath }),
    })
  }

  const overrideFrom = config.overrideFrom.trim()
  if (overrideFrom) {
    changes.push({
      label: 'From',
      detail: t('message.release.change.overrideFrom', { value: overrideFrom }),
    })
  }

  return changes
}
