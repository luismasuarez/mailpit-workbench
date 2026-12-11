export interface MessagesScope {
  tag: string | null
  q: string
  timeZone: string
}

export const keys = {
  info: ['info'] as const,
  webui: ['webui'] as const,
  messages: (scope: MessagesScope) => ['messages', scope] as const,
  allMessages: ['messages'] as const,
  message: (id: string) => ['message', id] as const,
  messageSource: (id: string, mode: 'text' | 'raw') =>
    ['message', id, 'source', mode] as const,
  allMessageDetails: ['message'] as const,
}
