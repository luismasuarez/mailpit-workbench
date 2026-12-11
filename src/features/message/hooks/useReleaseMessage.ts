import { useMutation } from '@tanstack/react-query'
import { releaseMessage } from '@/api/egress'

export interface ReleaseMessageVariables {
  id: string
  to: string[]
}

/**
 * Release is an egress mutation: it is not idempotent, must not retry, and
 * does not change the mailbox, so it never invalidates list or info caches.
 */
export function useReleaseMessage() {
  return useMutation({
    mutationFn: ({ id, to }: ReleaseMessageVariables) => releaseMessage(id, to),
    retry: 0,
  })
}
