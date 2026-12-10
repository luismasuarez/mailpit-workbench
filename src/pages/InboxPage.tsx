import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DeleteDialog } from '../components/DeleteDialog'
import { Button } from '../components/ds/Button'
import { InboxList, type InboxFilter } from '../components/InboxList'
import { MessageView } from '../components/MessageView'
import { Toast, type ToastState } from '../components/Toast'
import '../App.css'
import {
  deleteMessages,
  getHeaders,
  getMessage,
  listMessages,
  searchMessages,
  setRead,
  type MailpitHeaders,
  type MailpitMessageDetail,
  type MailpitMessageSummary,
} from '../lib/mailpit'

function buildSearchQuery(query: string, filter: InboxFilter): string {
  const parts: string[] = []
  if (query) parts.push(query)
  if (filter === 'unread') parts.push('is:unread')
  if (filter === 'attachments') parts.push('has:attachment')
  return parts.join(' ')
}

function readInitialSelectedId(): string | null {
  return new URLSearchParams(window.location.search).get('id')
}

export interface InboxPageProps {
  projectName: string
  onUnreadChange: (count: number) => void
}

export function InboxPage({ projectName, onUnreadChange }: InboxPageProps) {
  const [messages, setMessages] = useState<MailpitMessageSummary[]>([])
  const [total, setTotal] = useState(0)
  const [unread, setUnread] = useState(0)
  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [filter, setFilter] = useState<InboxFilter>('all')
  const [limit, setLimit] = useState(50)

  const [selectedId, setSelectedId] = useState<string | null>(readInitialSelectedId)
  const [selected, setSelected] = useState<MailpitMessageSummary | null>(null)
  const [detail, setDetail] = useState<MailpitMessageDetail | null>(null)
  const [headers, setHeaders] = useState<MailpitHeaders | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [previewKey, setPreviewKey] = useState(0)

  const [toast, setToast] = useState<ToastState | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const listSeq = useRef(0)
  const detailSeq = useRef(0)
  const toastTimer = useRef<number | null>(null)
  const messagesRef = useRef(messages)
  const globalUnreadRef = useRef(0)

  const selectedSummary = useMemo(() => {
    if (!selectedId) return selected
    return messages.find((message) => message.ID === selectedId) ?? selected
  }, [messages, selected, selectedId])

  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  const clearSelection = useCallback(() => {
    setSelectedId(null)
    setSelected(null)
    setDetail(null)
    setHeaders(null)
    setDetailError(null)
    setDetailLoading(false)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const next = query.trim()
      if (next === debouncedQuery) return
      setDebouncedQuery(next)
      setLimit(50)
      clearSelection()
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query, debouncedQuery, clearSelection])

  const fetchList = useCallback(
    async (silent = false) => {
      const seq = ++listSeq.current
      if (!silent) setLoadingList(true)

      const searchQuery = buildSearchQuery(debouncedQuery, filter)

      try {
        const nextList = searchQuery
          ? await searchMessages(searchQuery, limit)
          : await listMessages(limit)

        if (seq !== listSeq.current) return

        setMessages(nextList.messages)
        setTotal(nextList.messages_count)
        setUnread(nextList.messages_unread)
        globalUnreadRef.current = nextList.unread
        onUnreadChange(nextList.unread)
        setListError(null)
      } catch (cause) {
        if (seq !== listSeq.current) return
        setListError(
          cause instanceof Error ? cause.message : 'No se pudo conectar con Mailpit.',
        )
      } finally {
        if (seq === listSeq.current && !silent) setLoadingList(false)
      }
    },
    [debouncedQuery, filter, limit, onUnreadChange],
  )

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- initial list fetch
    void fetchList()
  }, [fetchList])

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void fetchList(true)
    }, 2000)
    return () => window.clearInterval(interval)
  }, [fetchList])

  const loadDetail = useCallback(
    async (id: string) => {
      const seq = ++detailSeq.current
      const wasUnread = messagesRef.current.some(
        (message) => message.ID === id && !message.Read,
      )
      setDetailLoading(true)
      setDetailError(null)

      try {
        const [nextDetail, nextHeaders] = await Promise.all([
          getMessage(id),
          getHeaders(id),
        ])
        if (seq !== detailSeq.current) return

        setDetail(nextDetail)
        setHeaders(nextHeaders)
        setMessages((prev) =>
          prev.map((message) =>
            message.ID === id ? { ...message, Read: true } : message,
          ),
        )
        setSelected((prev) =>
          prev && prev.ID === id ? { ...prev, Read: true } : prev,
        )

        if (wasUnread) {
          setUnread((current) => Math.max(0, current - 1))
          const nextGlobal = Math.max(0, globalUnreadRef.current - 1)
          globalUnreadRef.current = nextGlobal
          onUnreadChange(nextGlobal)
        }
      } catch (cause) {
        if (seq !== detailSeq.current) return
        setDetailError(
          cause instanceof Error ? cause.message : 'No se pudo abrir el mensaje.',
        )
      } finally {
        if (seq === detailSeq.current) setDetailLoading(false)
      }
    },
    [onUnreadChange],
  )

  useEffect(() => {
    if (!selectedId) return
    // oxlint-disable-next-line react/set-state-in-effect -- loading message detail
    void loadDetail(selectedId)
  }, [selectedId, loadDetail])

  useEffect(() => {
    const url = new URL(window.location.href)
    if (selectedId) url.searchParams.set('id', selectedId)
    else url.searchParams.delete('id')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  }, [selectedId])

  const showToast = useCallback(
    (
      message: string,
      tone: 'success' | 'error' = 'success',
      actionLabel?: string,
      onAction?: () => void,
    ) => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
      const next: ToastState = { id: Date.now(), message, tone, actionLabel, onAction }
      setToast(next)
      toastTimer.current = window.setTimeout(() => {
        setToast((current) => (current?.id === next.id ? null : current))
      }, 4000)
    },
    [],
  )

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    },
    [],
  )

  const handleSelect = useCallback(
    (id: string) => {
      setSelectedId(id)
      setSelected(messages.find((message) => message.ID === id) ?? null)
      setDetail(null)
      setHeaders(null)
      setDetailError(null)
    },
    [messages],
  )

  const handleBack = useCallback(() => {
    clearSelection()
  }, [clearSelection])

  const handleFilterChange = useCallback(
    (next: InboxFilter) => {
      setFilter(next)
      setLimit(50)
      clearSelection()
    },
    [clearSelection],
  )

  const handleLoadMore = useCallback(() => {
    setLimit((current) => current + 50)
  }, [])

  const handleRefreshList = useCallback(() => {
    void fetchList()
  }, [fetchList])

  const handleRefreshDetail = useCallback(() => {
    if (!selectedId) return
    void loadDetail(selectedId)
    setPreviewKey((current) => current + 1)
  }, [selectedId, loadDetail])

  const handleToggleRead = useCallback(async () => {
    const target = selectedSummary
    if (!target) return
    const nextRead = !target.Read

    try {
      await setRead([target.ID], nextRead)
      setMessages((prev) =>
        prev.map((message) =>
          message.ID === target.ID ? { ...message, Read: nextRead } : message,
        ),
      )
      setSelected((prev) =>
        prev && prev.ID === target.ID ? { ...prev, Read: nextRead } : prev,
      )

      const delta = nextRead ? -1 : 1
      setUnread((current) => Math.max(0, current + delta))
      const nextGlobal = Math.max(0, globalUnreadRef.current + delta)
      globalUnreadRef.current = nextGlobal
      onUnreadChange(nextGlobal)

      showToast(
        nextRead ? 'Marcado como leído' : 'Marcado como no leído',
        'success',
        'Deshacer',
        () => {
          void setRead([target.ID], !nextRead)
            .then(() => {
              setMessages((prev) =>
                prev.map((message) =>
                  message.ID === target.ID
                    ? { ...message, Read: !nextRead }
                    : message,
                ),
              )
              setSelected((prev) =>
                prev && prev.ID === target.ID
                  ? { ...prev, Read: !nextRead }
                  : prev,
              )
              const undoDelta = nextRead ? 1 : -1
              setUnread((current) => Math.max(0, current + undoDelta))
              const undoGlobal = Math.max(
                0,
                globalUnreadRef.current + undoDelta,
              )
              globalUnreadRef.current = undoGlobal
              onUnreadChange(undoGlobal)
            })
            .catch(() => showToast('No se pudo deshacer.', 'error'))
        },
      )
    } catch (cause) {
      showToast(
        cause instanceof Error ? cause.message : 'No se pudo cambiar el estado.',
        'error',
      )
    }
  }, [selectedSummary, showToast, onUnreadChange])

  const handleDelete = useCallback(() => {
    if (selectedSummary) setDeleteOpen(true)
  }, [selectedSummary])

  const closeDeleteDialog = useCallback(() => {
    if (!deleting) setDeleteOpen(false)
  }, [deleting])

  const handleConfirmDelete = useCallback(async () => {
    const target = selectedSummary
    if (!target) return

    setDeleting(true)
    try {
      await deleteMessages([target.ID])
      setMessages((prev) => prev.filter((message) => message.ID !== target.ID))
      setTotal((current) => Math.max(0, current - 1))
      clearSelection()
      setDeleteOpen(false)
      showToast('Mensaje eliminado.')
      void fetchList(true)
    } catch (cause) {
      showToast(
        cause instanceof Error ? cause.message : 'No se pudo eliminar el mensaje.',
        'error',
      )
    } finally {
      setDeleting(false)
    }
  }, [selectedSummary, showToast, fetchList, clearSelection])

  return (
    <div className="wb-page wb-page-enter">
      <header className="wb-page__head">
        <div>
          <h1 className="wb-page__title">Inbox</h1>
          <p className="wb-page__meta">
            {total} {total === 1 ? 'mensaje' : 'mensajes'} · {unread} sin leer ·{' '}
            {projectName}
          </p>
        </div>
        <div className="wb-page__actions">
          <Button icon="refresh" onClick={handleRefreshList} disabled={loadingList}>
            Actualizar
          </Button>
        </div>
      </header>

      <div className={`inbox-layout${selectedId ? ' inbox-layout--detail' : ''}`}>
        <InboxList
          messages={messages}
          selectedId={selectedId}
          filter={filter}
          onFilterChange={handleFilterChange}
          query={query}
          onQueryChange={setQuery}
          loading={loadingList}
          error={listError}
          total={total}
          unread={unread}
          hasMore={total > messages.length}
          onLoadMore={handleLoadMore}
          onSelect={handleSelect}
          onRetry={handleRefreshList}
        />

        <MessageView
          key={selectedId ?? 'empty'}
          summary={selectedSummary}
          detail={detail}
          headers={headers}
          read={selectedSummary?.Read ?? true}
          loading={detailLoading}
          error={detailError}
          previewKey={previewKey}
          onBack={handleBack}
          onRefresh={handleRefreshDetail}
          onToggleRead={() => void handleToggleRead()}
          onDelete={handleDelete}
          onRetry={handleRefreshDetail}
        />
      </div>

      {toast ? <Toast toast={toast} onDismiss={() => setToast(null)} /> : null}

      <DeleteDialog
        open={deleteOpen}
        subject={selectedSummary?.Subject ?? detail?.Subject ?? ''}
        busy={deleting}
        onCancel={closeDeleteDialog}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
