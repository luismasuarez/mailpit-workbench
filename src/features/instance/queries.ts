import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { keys } from '@/api/keys'
import { getInfo, getWebUiConfig } from '@/api/instance'

export function useInfo() {
  return useQuery({
    queryKey: keys.info,
    queryFn: ({ signal }) => getInfo(signal),
    staleTime: 30_000,
  })
}

export function useWebUi() {
  return useQuery({
    queryKey: keys.webui,
    queryFn: ({ signal }) => getWebUiConfig(signal),
    staleTime: 5 * 60_000,
  })
}

export type ChaosStatus = 'loading' | 'enabled' | 'disabled' | 'unknown'

/**
 * Single read path for Mailpit instance capabilities. Query is the source of
 * truth; no Context. If `/webui` fails, the flags stay false and the mailbox
 * keeps working. `chaosStatus` keeps the third state: a failed `/webui` is
 * "unknown", never "disabled".
 */
export function useCapabilities() {
  const infoQuery = useInfo()
  const webuiQuery = useWebUi()
  const info = infoQuery.data
  const webui = webuiQuery.data
  const ready = infoQuery.isSuccess && webuiQuery.isSuccess
  const webuiError = webuiQuery.isError
  const refetchWebUi = webuiQuery.refetch

  return useMemo(() => {
    const relay = webui?.MessageRelay
    const chaosStatus: ChaosStatus = webui
      ? webui.ChaosEnabled
        ? 'enabled'
        : 'disabled'
      : webuiError
        ? 'unknown'
        : 'loading'

    return {
      version: info?.Version ?? null,
      latestVersion: info?.LatestVersion ?? null,
      label: webui?.Label ?? '',
      database: info?.Database ?? '',
      databaseSize: info?.DatabaseSize ?? 0,
      messages: info?.Messages ?? 0,
      unread: info?.Unread ?? 0,
      tags: info?.Tags ?? {},
      relayEnabled: relay?.Enabled ?? false,
      smtpServer: relay?.SMTPServer ?? '',
      returnPath: relay?.ReturnPath ?? '',
      allowedRecipients: relay?.AllowedRecipients ?? '',
      blockedRecipients: relay?.BlockedRecipients ?? '',
      overrideFrom: relay?.OverrideFrom ?? '',
      preserveMessageIDs: relay?.PreserveMessageIDs ?? false,
      spamAssassin: webui?.SpamAssassin ?? false,
      rspamd: webui?.Rspamd ?? false,
      chaosEnabled: webui?.ChaosEnabled ?? false,
      chaosStatus,
      duplicatesIgnored: webui?.DuplicatesIgnored ?? false,
      hideDeleteAllButton: webui?.HideDeleteAllButton ?? false,
      ready,
      refetchWebUi,
    }
  }, [info, webui, ready, webuiError, refetchWebUi])
}
