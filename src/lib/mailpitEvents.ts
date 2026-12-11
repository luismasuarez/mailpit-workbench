import type { MailpitMessageSummary } from '../api/types'

/**
 * Mailpit broadcasts UI events over `/api/events`, an undocumented WebSocket
 * endpoint. The payloads are not part of the stable REST API, so consumers
 * should ignore unknown types and malformed frames.
 */
export type MailpitEvent =
  | { Type: 'new'; Data: MailpitMessageSummary }
  | { Type: 'update'; Data: { ID: string; Read?: boolean; Tags?: string[] } }
  | { Type: 'delete'; Data: { ID: string } }
  | { Type: 'stats'; Data: { Total: number; Unread: number; Version: string } }
  | { Type: 'prune'; Data: null }
  | { Type: 'truncate'; Data: null }
  | { Type: 'error'; Data: unknown }

export interface MailpitEventHandlers {
  onOpen?: () => void
  onClose?: () => void
  onEvent?: (event: MailpitEvent) => void
}

const RETRY_DELAYS_MS = [1000, 2000, 5000, 10000, 30000]

/** Same origin as the app so the Vite proxy (HTTP and WS) applies. */
export function mailpitEventsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${window.location.host}/api/events`
}

/**
 * Subscribes to Mailpit events and reconnects with exponential backoff.
 * Mailpit does not replay missed events, so callers must refetch state after
 * a successful reconnect.
 */
export function subscribeMailpitEvents(handlers: MailpitEventHandlers): () => void {
  let socket: WebSocket | null = null
  let retryTimer: number | null = null
  let attempts = 0
  let stopped = false

  const connect = () => {
    if (stopped) return

    socket = new WebSocket(mailpitEventsUrl())

    socket.addEventListener('open', () => {
      attempts = 0
      handlers.onOpen?.()
    })

    socket.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') return
      try {
        const parsed = JSON.parse(event.data) as MailpitEvent
        if (parsed && typeof parsed === 'object' && 'Type' in parsed) {
          handlers.onEvent?.(parsed)
        }
      } catch {
        // Mailpit may change its event shape; ignore frames we cannot parse.
      }
    })

    socket.addEventListener('close', () => {
      socket = null
      if (stopped) return
      handlers.onClose?.()
      const delay = RETRY_DELAYS_MS[Math.min(attempts, RETRY_DELAYS_MS.length - 1)]
      attempts += 1
      retryTimer = window.setTimeout(connect, delay)
    })
  }

  // Deferring the first connect lets React StrictMode cancel the throwaway
  // mount before a socket is opened, avoiding a failed handshake in dev.
  retryTimer = window.setTimeout(connect, 0)

  return () => {
    stopped = true
    if (retryTimer !== null) window.clearTimeout(retryTimer)
    socket?.close()
  }
}
