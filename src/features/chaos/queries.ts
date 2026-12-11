import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getChaos, setChaos } from '@/api/chaos'
import { keys } from '@/api/keys'
import type { ChaosTriggers } from '@/api/types'

export interface UseChaosOptions {
  enabled: boolean
}

/**
 * Mailpit emits no WebSocket event for chaos. While the settings section or
 * the global banner is mounted, poll every 30 s so a change made by another
 * client cannot stay hidden. The interval stops when `enabled` is false.
 */
export function useChaos({ enabled }: UseChaosOptions) {
  return useQuery({
    queryKey: keys.chaos,
    queryFn: ({ signal }) => getChaos(signal),
    staleTime: 30_000,
    enabled,
    refetchInterval: enabled ? 30_000 : false,
  })
}

export function useSetChaos() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (triggers: ChaosTriggers) => setChaos(triggers),
    retry: 0,
    onSuccess: (updated) => {
      queryClient.setQueryData(keys.chaos, updated)
      void queryClient.invalidateQueries({ queryKey: keys.chaos })
      void queryClient.invalidateQueries({ queryKey: keys.info })
    },
  })
}
