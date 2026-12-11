import { useQuery } from '@tanstack/react-query'
import { getRspamdCheck, getSaCheck, type SpamCheckKind } from '@/api/checks'
import { keys } from '@/api/keys'

/** Spam checks run when the Spam sub-tab is active and a service is available. */
export function useSpamCheck(id: string | null, kind: SpamCheckKind, enabled: boolean) {
  return useQuery({
    queryKey: keys.spamCheck(id ?? '', kind),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('No message selected')
      return kind === 'rspamd'
        ? getRspamdCheck(id, signal)
        : getSaCheck(id, signal)
    },
    enabled: Boolean(id) && enabled,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  })
}
