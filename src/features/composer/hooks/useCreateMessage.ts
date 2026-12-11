import { useMutation, useQueryClient } from '@tanstack/react-query'
import { sendMessage } from '@/api/egress'
import { keys } from '@/api/keys'
import type { MailpitSendRequest } from '@/api/types'

/**
 * Send is a mutation, not a query: it is not idempotent, must not retry, and
 * invalidates the list/info cache in case the WebSocket is not connected.
 */
export function useCreateMessage() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (request: MailpitSendRequest) => sendMessage(request),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: keys.allMessages })
      void queryClient.invalidateQueries({ queryKey: keys.info })
    },
  })
}
