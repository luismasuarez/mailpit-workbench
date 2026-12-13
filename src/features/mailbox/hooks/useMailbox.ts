import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useI18n } from '@/app/i18n-context'
import { usePreferences } from '@/app/preferences-context'
import { keys } from '@/api/keys'
import { describeMailpitError } from '@/api/errors'
import { listMessages, searchMessages } from '@/api/messages'
import { projectTagsFromCounts, UNASSIGNED } from '@/lib/tags'
import { useActiveTag } from './useActiveTag'
import { useMailboxParams } from './useMailboxParams'

/**
 * Mailpit stores 500 messages by default, so one request covers the whole
 * mailbox and local pagination keeps the ordering correct.
 */
const LOAD_LIMIT = 500
const SEARCH_DEBOUNCE_MS = 250

function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])

  return debounced
}

export function useMailbox() {
  const { tag, info } = useActiveTag()
  const params = useMailboxParams()
  const { preferences } = usePreferences()
  const { locale, t } = useI18n()
  const queryClient = useQueryClient()

  const {
    page,
    pageSize,
    query: rawQuery,
    selectedId,
    setPage,
    setPageSize,
    setQuery,
    select,
    clearSelection,
    closeMessage,
  } = params
  const debouncedQuery = useDebouncedValue(rawQuery.trim(), SEARCH_DEBOUNCE_MS)
  const projectTags = useMemo(
    () => projectTagsFromCounts(info.data?.Tags, locale),
    [info.data?.Tags, locale],
  )

  // Project scope uses Mailpit's own search syntax. "Sin proyecto" excludes
  // every known project tag; unknown wb.project.* tags still show up there.
  const scopeQuery =
    tag === UNASSIGNED
      ? projectTags.map((projectTag) => `-tag:${projectTag}`).join(' ')
      : tag
        ? `tag:${tag}`
        : ''
  const searchQuery = [scopeQuery, debouncedQuery].filter(Boolean).join(' ')
  const hasQuery = rawQuery.trim().length > 0
  const scope = useMemo(
    () => ({ tag, q: debouncedQuery, timeZone: preferences.timeZone }),
    [tag, debouncedQuery, preferences.timeZone],
  )

  const listQuery = useQuery({
    queryKey: keys.messages(scope),
    queryFn: ({ signal }) =>
      searchQuery
        ? searchMessages(searchQuery, LOAD_LIMIT, preferences.timeZone, signal)
        : listMessages(LOAD_LIMIT, signal),
    placeholderData: keepPreviousData,
    enabled: tag !== UNASSIGNED || info.isFetched,
  })

  const messages = useMemo(() => listQuery.data?.messages ?? [], [listQuery.data])
  const matchingCount = listQuery.data?.messages_count ?? 0
  const unread = listQuery.data?.messages_unread ?? 0
  const lastReceived = messages[0]?.Created ?? null

  const start = page * pageSize
  const visible = useMemo(
    () => messages.slice(start, start + pageSize),
    [messages, start, pageSize],
  )
  const maxPage = Math.max(0, Math.ceil(messages.length / pageSize) - 1)

  // Keep the page inside the loaded window without writing a new history entry.
  useEffect(() => {
    if (!listQuery.data || listQuery.isPlaceholderData) return
    if (page > maxPage) setPage(maxPage)
  }, [listQuery.data, listQuery.isPlaceholderData, page, maxPage, setPage])

  const selectedSummary = useMemo(
    () => messages.find((message) => message.ID === selectedId) ?? null,
    [messages, selectedId],
  )

  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: keys.messages(scope) })
    void queryClient.invalidateQueries({ queryKey: keys.info })
    if (selectedId) void queryClient.invalidateQueries({ queryKey: keys.message(selectedId) })
  }, [queryClient, scope, selectedId])

  const clearSearch = useCallback(() => setQuery(''), [setQuery])

  return {
    tag,
    messages,
    visible,
    matchingCount,
    unread,
    lastReceived,
    loading: listQuery.isFetching || (tag === UNASSIGNED && !info.isFetched),
    error: listQuery.error ? describeMailpitError(listQuery.error, undefined, t) : null,
    query: rawQuery,
    setQuery,
    hasQuery,
    searchQuery,
    page,
    setPage,
    pageSize,
    setPageSize,
    rangeStart: visible.length > 0 ? start + 1 : 0,
    rangeEnd: start + visible.length,
    canPrev: page > 0,
    canNext: start + pageSize < messages.length,
    windowGuard:
      matchingCount > messages.length
        ? { shown: messages.length, total: matchingCount }
        : null,
    selectedId,
    select,
    clearSelection,
    closeMessage,
    selectedSummary,
    clearSearch,
    refresh,
  }
}

export type MailboxController = ReturnType<typeof useMailbox>
