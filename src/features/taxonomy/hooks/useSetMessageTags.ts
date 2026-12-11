import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query'
import { keys } from '@/api/keys'
import { setMessageTags as requestSetMessageTags } from '@/api/tags'
import type {
  MailpitHeaders,
  MailpitListResponse,
  MailpitMessageDetail,
} from '@/api/types'

export interface SetMessageTagsVariables {
  ids: string[]
  tags: string[]
}

interface MessageDetailCache {
  message: MailpitMessageDetail
  headers: MailpitHeaders
}

interface SetMessageTagsContext {
  lists: Array<[QueryKey, MailpitListResponse | undefined]>
  details: Array<[string, MessageDetailCache | undefined]>
}

function patchLists(
  current: MailpitListResponse | undefined,
  ids: Set<string>,
  tags: string[],
): MailpitListResponse | undefined {
  if (!current) return current

  return {
    ...current,
    messages: current.messages.map((message) =>
      ids.has(message.ID) ? { ...message, Tags: [...tags] } : message,
    ),
  }
}

function patchDetail(
  current: MessageDetailCache | undefined,
  tags: string[],
): MessageDetailCache | undefined {
  if (!current) return current

  return {
    ...current,
    message: { ...current.message, Tags: [...tags] },
  }
}

/**
 * Optimistic replacement of a message tag list. Mailpit's `PUT /tags`
 * overwrites the whole list, so every cache keeps the exact array the caller
 * sent; on failure the previous list is restored before invalidating.
 */
export function useSetMessageTags() {
  const queryClient = useQueryClient()

  return useMutation<void, unknown, SetMessageTagsVariables, SetMessageTagsContext>({
    mutationFn: ({ ids, tags }) => requestSetMessageTags(ids, tags),
    onMutate: async ({ ids, tags }) => {
      const idSet = new Set(ids)
      await queryClient.cancelQueries({ queryKey: keys.allMessages })
      await Promise.all(
        ids.map((id) =>
          queryClient.cancelQueries({
            queryKey: keys.message(id),
            exact: true,
          }),
        ),
      )

      const lists = queryClient.getQueriesData<MailpitListResponse>({
        queryKey: keys.allMessages,
      })
      const details = ids.map(
        (id) =>
          [
            id,
            queryClient.getQueryData<MessageDetailCache>(keys.message(id)),
          ] as [string, MessageDetailCache | undefined],
      )

      queryClient.setQueriesData<MailpitListResponse>(
        { queryKey: keys.allMessages },
        (current) => patchLists(current, idSet, tags),
      )
      for (const id of ids) {
        queryClient.setQueryData<MessageDetailCache>(keys.message(id), (current) =>
          patchDetail(current, tags),
        )
      }

      return { lists, details }
    },
    onError: (_error, _variables, context) => {
      for (const [key, data] of context?.lists ?? []) {
        queryClient.setQueryData(key, data)
      }
      for (const [id, data] of context?.details ?? []) {
        queryClient.setQueryData(keys.message(id), data)
      }
    },
    onSettled: async (_data, _error, variables) => {
      // Refresh the catalog first: the mailbox scope for "Sin proyecto" is
      // derived from known project tags, so the list refetch must see the
      // updated `/info` response.
      await queryClient.invalidateQueries({ queryKey: keys.info })
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.allMessages }),
        ...variables.ids.map((id) =>
          queryClient.invalidateQueries({
            queryKey: keys.message(id),
            exact: true,
          }),
        ),
      ])
    },
  })
}
