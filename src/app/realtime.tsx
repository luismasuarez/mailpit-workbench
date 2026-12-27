import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { keys } from '@/api/keys'
import type { MailpitInfo, MailpitMessageSummary } from '@/api/types'
import { subscribeMailpitEvents } from '@/lib/mailpitEvents'

const INVALIDATE_DEBOUNCE_MS = 350
const POLLING_INTERVAL_MS = 15_000

/**
 * Bridges Mailpit WebSocket events into the Query cache. The socket is the
 * primary refresh path; polling only runs while it is closed.
 */
export interface RealtimeOptions {
  /** Called for each WebSocket `new` event before the cache refreshes. */
  onNewMessage?: (message: MailpitMessageSummary) => void
}

export function useRealtime(options: RealtimeOptions = {}) {
  const queryClient = useQueryClient()
  const [live, setLive] = useState(false)
  const hasConnected = useRef(false)
  const invalidateTimer = useRef<number | null>(null)
  const onNewMessageRef = useRef(options.onNewMessage)

  useEffect(() => {
    onNewMessageRef.current = options.onNewMessage
  }, [options.onNewMessage])

  useEffect(() => {
    const invalidateMessagesAndInfo = () => {
      if (invalidateTimer.current !== null) window.clearTimeout(invalidateTimer.current)
      invalidateTimer.current = window.setTimeout(() => {
        invalidateTimer.current = null
        void queryClient.invalidateQueries({ queryKey: keys.allMessages })
        void queryClient.invalidateQueries({ queryKey: keys.info })
      }, INVALIDATE_DEBOUNCE_MS)
    }

    const unsubscribe = subscribeMailpitEvents({
      onOpen: () => {
        setLive(true)
        if (hasConnected.current) void queryClient.invalidateQueries()
        else hasConnected.current = true
      },
      onClose: () => setLive(false),
      onEvent: (event) => {
        switch (event.Type) {
          case 'stats':
            queryClient.setQueryData<MailpitInfo>(keys.info, (current) =>
              current
                ? {
                    ...current,
                    Version: event.Data.Version,
                    Messages: event.Data.Total,
                    Unread: event.Data.Unread,
                  }
                : current,
            )
            return
          case 'new':
            onNewMessageRef.current?.(event.Data)
            queryClient.setQueryData<MailpitInfo>(keys.info, (current) =>
              current
                ? {
                    ...current,
                    Messages: current.Messages + 1,
                    Unread: current.Unread + (event.Data.Read ? 0 : 1),
                  }
                : current,
            )
            invalidateMessagesAndInfo()
            return
          case 'update':
          case 'delete':
            void queryClient.invalidateQueries({ queryKey: keys.message(event.Data.ID) })
            invalidateMessagesAndInfo()
            return
          case 'prune':
          case 'truncate':
            void queryClient.invalidateQueries({ queryKey: keys.allMessageDetails })
            invalidateMessagesAndInfo()
            return
          default:
            return
        }
      },
    })

    return () => {
      unsubscribe()
      if (invalidateTimer.current !== null) {
        window.clearTimeout(invalidateTimer.current)
        invalidateTimer.current = null
      }
    }
  }, [queryClient])

  useEffect(() => {
    if (live) return

    // Keep polling even in background tabs: timers are throttled by browsers,
    // but the unread badge still catches up when the WebSocket is unavailable.
    const interval = window.setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: keys.allMessages })
      void queryClient.invalidateQueries({ queryKey: keys.info })
    }, POLLING_INTERVAL_MS)

    return () => window.clearInterval(interval)
  }, [live, queryClient])

  return { live }
}
