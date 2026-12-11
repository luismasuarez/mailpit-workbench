import { useQuery } from '@tanstack/react-query'
import { getHtmlCheck } from '@/api/checks'
import { keys } from '@/api/keys'

/**
 * HTML checks are snapshot-based. `staleTime: 0` means entering the HTML
 * sub-tab requests a fresh result; "Recalcular" calls `refetch`.
 */
export function useHtmlCheck(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: keys.htmlCheck(id ?? ''),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('No message selected')
      return getHtmlCheck(id, signal)
    },
    enabled: Boolean(id) && enabled,
    staleTime: 0,
    retry: false,
  })
}
