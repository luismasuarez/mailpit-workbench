import { useQuery } from '@tanstack/react-query'
import { keys } from '@/api/keys'
import { getMessageText, getRawMessage } from '@/api/messages'

export type MessageSourceMode = 'rendered' | 'html' | 'text' | 'raw'

/**
 * Text and raw bodies are fetched on demand. Rendered and HTML source modes
 * read from the already-loaded message detail and never touch these endpoints.
 */
export function useMessageSource(id: string | null, mode: MessageSourceMode) {
  const active = mode === 'text' || mode === 'raw'
  const sourceMode = mode === 'raw' ? 'raw' : 'text'

  return useQuery({
    queryKey: keys.messageSource(id ?? '', sourceMode),
    queryFn: ({ signal }) => {
      if (!id) throw new Error('No message selected')
      return sourceMode === 'raw' ? getRawMessage(id, signal) : getMessageText(id, signal)
    },
    enabled: Boolean(id) && active,
    staleTime: 5 * 60_000,
  })
}
