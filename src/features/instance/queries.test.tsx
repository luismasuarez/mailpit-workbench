import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createTestWrapper } from '@/test/render'
import { jsonResponse, makeInfo, makeWebUi } from '@/test/fixtures'
import { useCapabilities, useWebUi } from './queries'

afterEach(() => {
  vi.unstubAllGlobals()
})

function installFetchMock(handler: (url: string) => Response) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => handler(String(input)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('useCapabilities', () => {
  it('combines info and webui and requests each resource once', async () => {
    const fetchMock = installFetchMock((url) => {
      if (url.includes('/api/v1/info')) {
        return jsonResponse(
          makeInfo({
            Version: 'v1.34.1',
            LatestVersion: 'v1.35.0',
            Database: '/data/mailpit.db',
            DatabaseSize: 2048,
            Messages: 5,
            Unread: 2,
            Tags: { 'wb.project.alfa': 2 },
          }),
        )
      }
      if (url.includes('/api/v1/webui')) {
        return jsonResponse(
          makeWebUi({
            Label: 'Dev Mailpit',
            SpamAssassin: true,
            Rspamd: true,
            ChaosEnabled: true,
            DuplicatesIgnored: true,
            HideDeleteAllButton: true,
            MessageRelay: {
              Enabled: true,
              SMTPServer: 'smtp.local:25',
              ReturnPath: 'bounce@test.local',
              AllowedRecipients: '*@test.local',
              BlockedRecipients: 'blocked@test.local',
              OverrideFrom: 'override@test.local',
              PreserveMessageIDs: true,
            },
          }),
        )
      }
      return jsonResponse({}, 404)
    })

    const { result } = renderHook(() => useCapabilities(), {
      wrapper: createTestWrapper(),
    })

    await waitFor(() => expect(result.current.ready).toBe(true))

    expect(result.current).toMatchObject({
      version: 'v1.34.1',
      latestVersion: 'v1.35.0',
      label: 'Dev Mailpit',
      database: '/data/mailpit.db',
      databaseSize: 2048,
      messages: 5,
      unread: 2,
      tags: { 'wb.project.alfa': 2 },
      relayEnabled: true,
      smtpServer: 'smtp.local:25',
      returnPath: 'bounce@test.local',
      allowedRecipients: '*@test.local',
      blockedRecipients: 'blocked@test.local',
      overrideFrom: 'override@test.local',
      preserveMessageIDs: true,
      spamAssassin: true,
      rspamd: true,
      chaosEnabled: true,
      duplicatesIgnored: true,
      hideDeleteAllButton: true,
      ready: true,
    })

    const urls = fetchMock.mock.calls.map(([input]) => String(input))
    expect(urls.filter((url) => url.includes('/api/v1/info'))).toHaveLength(1)
    expect(urls.filter((url) => url.includes('/api/v1/webui'))).toHaveLength(1)
  })

  it('keeps info and defaults webui flags to false when /webui fails', async () => {
    const fetchMock = installFetchMock((url) => {
      if (url.includes('/api/v1/info')) {
        return jsonResponse(makeInfo({ Version: 'v1.34.1', Messages: 5 }))
      }
      if (url.includes('/api/v1/webui')) {
        return new Response('webui unavailable', {
          status: 503,
          statusText: 'Service Unavailable',
        })
      }
      return jsonResponse({}, 404)
    })

    const { result } = renderHook(
      () => ({ capabilities: useCapabilities(), webui: useWebUi() }),
      { wrapper: createTestWrapper() },
    )

    await waitFor(() => expect(result.current.webui.isError).toBe(true))

    expect(result.current.capabilities).toMatchObject({
      version: 'v1.34.1',
      messages: 5,
      label: '',
      relayEnabled: false,
      spamAssassin: false,
      rspamd: false,
      chaosEnabled: false,
      duplicatesIgnored: false,
      hideDeleteAllButton: false,
      ready: false,
    })

    const webuiCalls = fetchMock.mock.calls.filter(([input]) =>
      String(input).includes('/api/v1/webui'),
    )
    expect(webuiCalls).toHaveLength(1)
  })
})
