import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getHeaders,
  getMessage,
  listMessages,
  searchMessages,
  setRead,
  type MailpitHeaders,
  type MailpitMessageDetail,
  type MailpitMessageSummary,
} from '../../lib/mailpit'

export type InboxFilter = 'all' | 'unread' | 'attachments'
export type InboxSort = 'recent' | 'oldest'

export const PAGE_SIZES = [50, 100, 200] as const
export const PAGE_SIZE_DEFAULT = 50

/**
 * Mailpit stores 500 messages by default, so one request covers the whole
 * mailbox and local pagination keeps the ordering (recent/oldest) correct.
 */
const LOAD_LIMIT = 500
const SEARCH_DEBOUNCE_MS = 250

function errorMessage(reason: unknown): string {
  if (reason instanceof Error && reason.message.trim()) return reason.message
  return 'No se pudo conectar con Mailpit.'
}

function readInitialSelectedId(): string | null {
  return new URLSearchParams(window.location.search).get('id')
}

export function useInbox() {
  const [messages, setMessages] = useState<MailpitMessageSummary[]>([])
  const [matchingCount, setMatchingCount] = useState(0)
  /** Unread messages matching the current query. */
  const [unread, setUnread] = useState(0)
  /** Unread messages in the whole mailbox, used by the sidebar badge. */
  const [globalUnread, setGlobalUnread] = useState(0)
  const [lastReceived, setLastReceived] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [filter, setFilterState] = useState<InboxFilter>('all')
  const [sort, setSort] = useState<InboxSort>('recent')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSizeState] = useState<number>(PAGE_SIZE_DEFAULT)
  const [refreshToken, setRefreshToken] = useState(0)

  const [selectedId, setSelectedId] = useState<string | null>(readInitialSelectedId)
  const [detail, setDetail] = useState<MailpitMessageDetail | null>(null)
  const [headers, setHeaders] = useState<MailpitHeaders | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const messagesRef = useRef<MailpitMessageSummary[]>([])
  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  // Debounced free-text search; filter terms are appended to the same query.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), SEARCH_DEBOUNCE_MS)
    return () => window.clearTimeout(timer)
  }, [query])

  const filterTerm =
    filter === 'unread' ? 'is:unread' : filter === 'attachments' ? 'has:attachment' : ''
  const searchQuery = [debouncedQuery, filterTerm].filter(Boolean).join(' ')
  const hasFilters = query.trim().length > 0 || filter !== 'all'

  useEffect(() => {
    let cancelled = false
    // oxlint-disable-next-line react/set-state-in-effect -- request lifecycle
    setLoading(true)
    const request = searchQuery ? searchMessages(searchQuery, LOAD_LIMIT) : listMessages(LOAD_LIMIT)

    request
      .then((response) => {
        if (cancelled) return
        const next = sort === 'oldest' ? [...response.messages].reverse() : response.messages
        setMessages(next)
        setMatchingCount(response.messages_count ?? response.total)
        setUnread(response.messages_unread ?? response.unread)
        setError(null)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setError(errorMessage(reason))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [searchQuery, sort, refreshToken])

  // Baseline for the sidebar badge and the "último …" meta line.
  useEffect(() => {
    let cancelled = false
    listMessages(LOAD_LIMIT)
      .then((response) => {
        if (cancelled) return
        setGlobalUnread(response.unread)
        setLastReceived(response.messages[0]?.Created ?? null)
      })
      .catch(() => {
        // The list effect already reports connection errors.
      })
    return () => {
      cancelled = true
    }
  }, [refreshToken])

  // A new query, filter, sort or page size always starts on the first page.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- reset pagination
    setPage(0)
  }, [searchQuery, sort, pageSize])

  // A new query or filter invalidates the open message, but the initial
  // deep-linked selection must survive the first render.
  const lastSearchRef = useRef(searchQuery)
  useEffect(() => {
    if (lastSearchRef.current === searchQuery) return
    lastSearchRef.current = searchQuery
    setSelectedId(null)
  }, [searchQuery])

  // Keep the page inside the loaded window after a destructive action or a
  // mailbox that shrank between refreshes.
  useEffect(() => {
    if (page > 0 && messages.length > 0 && page * pageSize >= messages.length) {
      // oxlint-disable-next-line react/set-state-in-effect -- clamp page to data
      setPage(Math.max(0, Math.ceil(messages.length / pageSize) - 1))
    }
  }, [messages.length, page, pageSize])

  useEffect(() => {
    if (!selectedId) {
      // oxlint-disable-next-line react/set-state-in-effect -- clear stale detail
      setDetail(null)
      setHeaders(null)
      setDetailError(null)
      setDetailLoading(false)
      return
    }

    let cancelled = false
    setDetailLoading(true)
    setDetailError(null)

    Promise.all([getMessage(selectedId), getHeaders(selectedId)])
      .then(([message, headerMap]) => {
        if (cancelled) return
        setDetail(message)
        setHeaders(headerMap)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setDetail(null)
        setHeaders(null)
        setDetailError(errorMessage(reason))
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [selectedId, refreshToken])

  // Keep the deep link in sync without adding history entries.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (selectedId) url.searchParams.set('id', selectedId)
    else url.searchParams.delete('id')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [selectedId])

  const select = useCallback((id: string) => setSelectedId(id), [])

  const clearSelection = useCallback(() => setSelectedId(null), [])

  const setFilter = useCallback((next: InboxFilter) => setFilterState(next), [])

  const setPageSize = useCallback((next: number) => setPageSizeState(next), [])

  const clearFilters = useCallback(() => {
    setQuery('')
    setFilterState('all')
  }, [])

  const refresh = useCallback(() => setRefreshToken((value) => value + 1), [])

  const markRead = useCallback((id: string, read: boolean) => {
    const target = messagesRef.current.find((message) => message.ID === id)
    if (!target || target.Read === read) return

    const update = (nextRead: boolean) => {
      const delta = nextRead ? -1 : 1
      setMessages((current) =>
        current.map((message) => (message.ID === id ? { ...message, Read: nextRead } : message)),
      )
      setUnread((value) => Math.max(0, value + delta))
      setGlobalUnread((value) => Math.max(0, value + delta))
    }

    update(read)

    void setRead([id], read).catch(() => {
      // Revert the optimistic update when Mailpit rejects it.
      const revertDelta = read ? 1 : -1
      setMessages((current) =>
        current.map((message) => (message.ID === id ? { ...message, Read: !read } : message)),
      )
      setUnread((value) => Math.max(0, value + revertDelta))
      setGlobalUnread((value) => Math.max(0, value + revertDelta))
    })
  }, [])

  const isUnread = useCallback((id: string) => {
    const target = messagesRef.current.find((message) => message.ID === id)
    return target ? !target.Read : false
  }, [])

  const selectedSummary = useMemo(
    () => messages.find((message) => message.ID === selectedId) ?? null,
    [messages, selectedId],
  )

  const start = page * pageSize
  const visible = useMemo(
    () => messages.slice(start, start + pageSize),
    [messages, start, pageSize],
  )

  return {
    messages,
    visible,
    matchingCount,
    unread,
    globalUnread,
    lastReceived,
    loading,
    error,
    query,
    setQuery,
    filter,
    setFilter,
    sort,
    setSort,
    hasFilters,
    searchQuery,
    page,
    setPage,
    pageSize,
    setPageSize,
    rangeStart: visible.length > 0 ? start + 1 : 0,
    rangeEnd: start + visible.length,
    canPrev: page > 0,
    canNext: start + pageSize < messages.length,
    selectedId,
    select,
    clearSelection,
    selectedSummary,
    detail,
    headers,
    detailLoading,
    detailError,
    markRead,
    isUnread,
    clearFilters,
    refresh,
  }
}

export type InboxController = ReturnType<typeof useInbox>
