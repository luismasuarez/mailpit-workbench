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
): ReleaseChange[] {
  const changes: ReleaseChange[] = [
    {
      label: 'Date',
      detail: 'Se reescribe con la fecha y hora del reenvío.',
    },
    {
      label: 'Bcc',
      detail: 'Se elimina; no se reenvía la copia oculta.',
    },
    {
      label: 'Message-ID',
      detail: config.preserveMessageIDs
        ? 'Se conserva el Message-ID original.'
        : 'Se reescribe con un Message-ID nuevo.',
    },
  ]

  const returnPath = config.returnPath.trim()
  if (returnPath) {
    changes.push({
      label: 'Return-Path',
      detail: `Se fuerza a ${returnPath}.`,
    })
  }

  const overrideFrom = config.overrideFrom.trim()
  if (overrideFrom) {
    changes.push({
      label: 'From',
      detail: `Se sustituye por ${overrideFrom}.`,
    })
  }

  return changes
}
