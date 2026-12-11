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

/**
 * Single read path for Mailpit instance capabilities. Query is the source of
 * truth; no Context. If `/webui` fails, the flags stay false and the mailbox
 * keeps working.
 */
export function useCapabilities() {
  const infoQuery = useInfo()
  const webuiQuery = useWebUi()
  const info = infoQuery.data
  const webui = webuiQuery.data
  const ready = infoQuery.isSuccess && webuiQuery.isSuccess

  return useMemo(() => {
    const relay = webui?.MessageRelay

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
      duplicatesIgnored: webui?.DuplicatesIgnored ?? false,
      hideDeleteAllButton: webui?.HideDeleteAllButton ?? false,
      ready,
    }
  }, [info, webui, ready])
}
