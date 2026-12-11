import { useQuery } from '@tanstack/react-query'
import { keys } from '@/api/keys'
import { getHeaders, getMessage } from '@/api/messages'

export function useMessageDetail(id: string | null) {
  return useQuery({
    queryKey: keys.message(id ?? ''),
    queryFn: async ({ signal }) => {
      if (!id) throw new Error('No message selected')
      const [message, headers] = await Promise.all([
        getMessage(id, signal),
        getHeaders(id, signal),
      ])
      return { message, headers }
    },
    enabled: Boolean(id),
    staleTime: 30_000,
  })
}
