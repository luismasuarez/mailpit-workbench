import { useQuery } from '@tanstack/react-query'
import { getLinkCheck } from '@/api/checks'
import { keys } from '@/api/keys'

/**
 * Link checks are never automatic: `enabled` only becomes true after the
 * explicit "Comprobar enlaces" action. The `follow` flag is part of the key,
 * so a different flag is a different result.
 */
export function useLinkCheck(id: string | null, follow: boolean, enabled: boolean) {
  return useQuery({
    queryKey: keys.linkCheck(id ?? '', follow),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('No message selected')
      return getLinkCheck(id, follow, signal)
    },
    enabled: Boolean(id) && enabled,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  })
}
