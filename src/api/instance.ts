import { request } from './http'
import type { MailpitInfo, MailpitWebUiConfig } from './types'
import type { components } from './types.gen'

export function getInfo(signal?: AbortSignal): Promise<MailpitInfo> {
  return request<components['schemas']['AppInformation']>(
    '/api/v1/info',
    signal ? { signal } : undefined,
  ).then((info) => ({
    Version: info.Version ?? '',
    LatestVersion: info.LatestVersion ?? '',
    Database: info.Database ?? '',
    DatabaseSize: info.DatabaseSize ?? 0,
    Messages: info.Messages ?? 0,
    Unread: info.Unread ?? 0,
    Tags: info.Tags ?? {},
    RuntimeStats: {
      Uptime: info.RuntimeStats?.Uptime ?? 0,
      Memory: info.RuntimeStats?.Memory ?? 0,
      MessagesDeleted: info.RuntimeStats?.MessagesDeleted ?? 0,
      SMTPAccepted: info.RuntimeStats?.SMTPAccepted ?? 0,
      SMTPAcceptedSize: info.RuntimeStats?.SMTPAcceptedSize ?? 0,
      SMTPRejected: info.RuntimeStats?.SMTPRejected ?? 0,
      SMTPIgnored: info.RuntimeStats?.SMTPIgnored ?? 0,
    },
  }))
}

export function getWebUiConfig(signal?: AbortSignal): Promise<MailpitWebUiConfig> {
  return request<components['schemas']['WebUIConfiguration']>(
    '/api/v1/webui',
    signal ? { signal } : undefined,
  ).then((config) => ({
    Label: config.Label ?? '',
    SpamAssassin: config.SpamAssassin ?? false,
    Rspamd: config.Rspamd ?? false,
    ChaosEnabled: config.ChaosEnabled ?? false,
    DuplicatesIgnored: config.DuplicatesIgnored ?? false,
    HideDeleteAllButton: config.HideDeleteAllButton ?? false,
    MessageRelay: {
      Enabled: config.MessageRelay?.Enabled ?? false,
      SMTPServer: config.MessageRelay?.SMTPServer ?? '',
      ReturnPath: config.MessageRelay?.ReturnPath ?? '',
      AllowedRecipients: config.MessageRelay?.AllowedRecipients ?? '',
      BlockedRecipients: config.MessageRelay?.BlockedRecipients ?? '',
      OverrideFrom: config.MessageRelay?.OverrideFrom ?? '',
      PreserveMessageIDs: config.MessageRelay?.PreserveMessageIDs ?? false,
    },
  }))
}
