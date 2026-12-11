import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { usePreferences } from '@/app/preferences-context'
import { keys } from '@/api/keys'
import {
  deleteAllMessages as requestDeleteAllMessages,
  deleteMessages as requestDeleteMessages,
  deleteMessagesBySearch as requestDeleteMessagesBySearch,
  markAllRead as requestMarkAllRead,
  setRead,
} from '@/api/messages'
import type { MailpitListResponse } from '@/api/types'

interface MarkReadVariables {
  id: string
  read: boolean
}

function invalidateMessageState(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: keys.allMessages })
  void queryClient.invalidateQueries({ queryKey: keys.info })
}

/** Mailpit mutations that keep the mailbox list and instance info in sync. */
export function useMessageActions() {
  const queryClient = useQueryClient()
  const { preferences } = usePreferences()
  const timeZone = preferences.timeZone

  const markReadMutation = useMutation({
    mutationFn: ({ id, read }: MarkReadVariables) => setRead([id], read),
    onMutate: async ({ id, read }) => {
      await queryClient.cancelQueries({ queryKey: keys.allMessages })
      const snapshot = queryClient.getQueriesData<MailpitListResponse>({
        queryKey: keys.allMessages,
      })

      queryClient.setQueriesData<MailpitListResponse>(
        { queryKey: keys.allMessages },
        (current) => {
          if (!current) return current
          return {
            ...current,
            messages: current.messages.map((message) =>
              message.ID === id ? { ...message, Read: read } : message,
            ),
          }
        },
      )

      return { snapshot }
    },
    onError: (_error, _variables, context) => {
      for (const [key, data] of context?.snapshot ?? []) {
        if (data !== undefined) queryClient.setQueryData(key, data)
      }
    },
    onSettled: () => invalidateMessageState(queryClient),
  })

  const deleteMessagesMutation = useMutation({
    mutationFn: requestDeleteMessages,
    onSettled: () => invalidateMessageState(queryClient),
  })

  const deleteAllMessagesMutation = useMutation({
    mutationFn: () => requestDeleteAllMessages(),
    onSettled: () => invalidateMessageState(queryClient),
  })

  const deleteMessagesBySearchMutation = useMutation({
    mutationFn: (query: string) => requestDeleteMessagesBySearch(query, timeZone),
    onSettled: () => invalidateMessageState(queryClient),
  })

  const markAllReadMutation = useMutation({
    mutationFn: ({ read, search }: { read: boolean; search?: string }) =>
      requestMarkAllRead(read, search, timeZone),
    onSettled: () => invalidateMessageState(queryClient),
  })

  const markRead = markReadMutation.mutate

  return {
    markRead,
    deleteMessages: deleteMessagesMutation.mutateAsync,
    deleteAllMessages: deleteAllMessagesMutation.mutateAsync,
    deleteMessagesBySearch: deleteMessagesBySearchMutation.mutateAsync,
    markAllRead: markAllReadMutation.mutateAsync,
  }
}
