import { useCallback, useEffect, useRef, useState } from 'react'
import { CheckCheck, ChevronDown, ExternalLink, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { InboxList } from '@/components/InboxList'
import { MessageInspector } from '@/components/MessageInspector'
import {
  MessagePreview,
  type DetailTab,
  type Device,
  type SourceMode,
} from '@/components/MessagePreview'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { InboxToolbar } from '@/features/inbox/InboxToolbar'
import { useInbox } from '@/features/inbox/useInbox'
import { useIsMobile } from '@/hooks/use-mobile'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable'
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet'
import {
  deleteAllMessages,
  deleteMessages,
  deleteMessagesBySearch,
  markAllRead,
  MAILPIT_UI_URL,
} from '@/lib/mailpit'
import { formatRelative, pluralize } from '@/lib/format'
import { tagLabel, UNASSIGNED } from '@/lib/tags'
import '../features/inbox/inbox.css'

export interface InboxPageProps {
  tagFilter: string | null
  projectTags: string[]
  smtpAddress: string
}

type ConfirmState =
  | { kind: 'message'; id: string; subject: string }
  | { kind: 'bulk'; count: number; unread: number; scope: string }

export function InboxPage({ tagFilter, projectTags, smtpAddress }: InboxPageProps) {
  const inbox = useInbox(tagFilter, projectTags)
  const {
    messages,
    visible,
    matchingCount,
    unread,
    lastReceived,
    loading,
    error,
    query,
    setQuery,
    hasQuery,
    searchQuery,
    page,
    setPage,
    pageSize,
    setPageSize,
    rangeStart,
    rangeEnd,
    canPrev,
    canNext,
    selectedId,
    select,
    clearSelection,
    selectedSummary,
    detail,
    headers,
    detailLoading,
    detailError,
    markRead,
    clearSearch,
    refresh,
  } = inbox

  const isMobile = useIsMobile()
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [busy, setBusy] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [previewKey, setPreviewKey] = useState(0)
  // Kept above the message preview so comparing headers/source across
  // messages does not reset the active view.
  const [detailTab, setDetailTab] = useState<DetailTab>('preview')
  const [sourceMode, setSourceMode] = useState<SourceMode>('rendered')
  const [device, setDevice] = useState<Device>('desktop')

  const searchRef = useRef<HTMLInputElement>(null)
  const openedRef = useRef<string | null>(null)

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 4000)
    return () => window.clearInterval(interval)
  }, [refresh])

  // Opening an unread message marks it read and offers undo.
  useEffect(() => {
    if (!selectedId) {
      openedRef.current = null
      return
    }
    if (openedRef.current === selectedId) return

    const target = messages.find((message) => message.ID === selectedId)
    if (!target) return

    openedRef.current = selectedId
    if (target.Read) return

    markRead(selectedId, true)
    toast('Marcado como leído', {
      // One toast per message. Mailpit v1.34.1 does not persist Read:false
      // with IDs, so there is no reliable undo for this transition.
      id: `read-${selectedId}`,
      description: 'Mailpit v1.34.1 no permite volver a no leído.',
    })
  }, [selectedId, messages, markRead])

  const handleToggleRead = useCallback(() => {
    // Mailpit v1.34.1 accepts Read:false with IDs but does not persist it, so
    // the UI only offers the transition it can keep: unread -> read.
    if (!selectedSummary || selectedSummary.Read) return
    openedRef.current = selectedSummary.ID
    markRead(selectedSummary.ID, true)
    toast('Marcado como leído', {
      id: `read-toggle-${selectedSummary.ID}`,
      description: 'Mailpit v1.34.1 no permite volver a no leído.',
    })
  }, [selectedSummary, markRead])

  const handleSelect = useCallback(
    (id: string) => {
      setInspectorOpen(false)
      select(id)
    },
    [select],
  )

  const handleBack = useCallback(() => {
    setInspectorOpen(false)
    clearSelection()
  }, [clearSelection])

  const handleClearSearch = useCallback(() => {
    clearSearch()
  }, [clearSearch])

  const handleRefreshDetail = useCallback(() => {
    setPreviewKey((value) => value + 1)
    refresh()
  }, [refresh])

  const scopeName =
    tagFilter === UNASSIGNED
      ? 'Sin proyecto'
      : tagFilter
        ? tagLabel(tagFilter)
        : 'Todos los mensajes'
  const scopeLabel = query.trim()
    ? `${scopeName} · búsqueda: “${query.trim()}”`
    : scopeName

  const handleMarkAllRead = useCallback(async () => {
    if (busy || unread === 0) return

    setBusy(true)
    try {
      await markAllRead(true, searchQuery || undefined)
      setInspectorOpen(false)
      clearSelection()
      refresh()
      toast(
        unread === 1
          ? '1 mensaje marcado como leído'
          : `${unread} mensajes marcados como leídos`,
      )
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : 'No se pudieron marcar los mensajes.',
      )
    } finally {
      setBusy(false)
    }
  }, [busy, unread, searchQuery, clearSelection, refresh])

  const openBulkDelete = useCallback(() => {
    if (busy || matchingCount === 0) return
    setConfirm({
      kind: 'bulk',
      count: matchingCount,
      unread,
      scope: scopeLabel,
    })
  }, [busy, matchingCount, unread, scopeLabel])

  const handleDeleteSelected = useCallback(() => {
    if (!selectedSummary) return
    setConfirm({
      kind: 'message',
      id: selectedSummary.ID,
      subject: selectedSummary.Subject || '(sin asunto)',
    })
  }, [selectedSummary])

  const closeConfirm = useCallback(() => {
    if (!busy) setConfirm(null)
  }, [busy])

  const handleConfirmDelete = useCallback(async () => {
    if (!confirm || busy) return

    setBusy(true)
    try {
      if (confirm.kind === 'message') {
        await deleteMessages([confirm.id])
        toast.success('Mensaje eliminado.')
      } else {
        if (searchQuery) await deleteMessagesBySearch(searchQuery)
        else await deleteAllMessages()
        toast.success(
          confirm.count === 1
            ? '1 mensaje eliminado.'
            : `${confirm.count} mensajes eliminados.`,
        )
      }

      setInspectorOpen(false)
      clearSelection()
      setConfirm(null)
      refresh()
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'No se pudo eliminar.')
    } finally {
      setBusy(false)
    }
  }, [confirm, busy, searchQuery, clearSelection, refresh])

  // Keyboard shortcuts: j/k, u, r, /, ⌘K/Ctrl+K and Escape.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey) return

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (event.metaKey || event.ctrlKey) return
      if (confirm) return

      const target = event.target as HTMLElement
      if (
        target.closest('input, textarea, select, [contenteditable="true"]') ||
        target.getAttribute('role') === 'menu'
      ) {
        return
      }

      if (event.key === 'Escape') {
        if (inspectorOpen) {
          event.preventDefault()
          setInspectorOpen(false)
          return
        }
        if (selectedId) {
          event.preventDefault()
          handleBack()
        }
        return
      }

      if (event.key === 'j' || event.key === 'k') {
        event.preventDefault()
        if (visible.length === 0) return
        const index = visible.findIndex((message) => message.ID === selectedId)
        const nextId =
          index === -1
            ? visible[0].ID
            : visible[
                event.key === 'j'
                  ? Math.min(index + 1, visible.length - 1)
                  : Math.max(index - 1, 0)
              ].ID
        select(nextId)
        window.requestAnimationFrame(() => {
          const rows = document.querySelectorAll<HTMLElement>('.wb-message-row')
          for (const row of rows) {
            if (row.dataset.messageId === nextId) {
              row.focus()
              break
            }
          }
        })
      }

      if (event.key === 'u' && selectedSummary) {
        event.preventDefault()
        handleToggleRead()
      }

      if (event.key === 'r') {
        event.preventDefault()
        refresh()
      }

      if (event.key === '/') {
        event.preventDefault()
        searchRef.current?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    confirm,
    inspectorOpen,
    selectedId,
    selectedSummary,
    visible,
    select,
    handleBack,
    handleToggleRead,
    refresh,
  ])

  // The hook keeps the previous detail while the next one loads; never render
  // a message that does not belong to the current selection.
  const activeDetail = detail && detail.ID === selectedId ? detail : null
  const activeHeaders = activeDetail ? headers : null

  const listMeta = `${matchingCount} ${pluralize(matchingCount, 'mensaje', 'mensajes')} · ${unread} sin leer${
    lastReceived ? ` · último ${formatRelative(lastReceived)}` : ''
  }`

  const list = (
    <InboxList
      messages={visible}
      total={matchingCount}
      selectedId={selectedId}
      loading={loading}
      error={error}
      activeTag={tagFilter}
      smtpAddress={smtpAddress}
      pageSize={pageSize}
      rangeStart={rangeStart}
      rangeEnd={rangeEnd}
      canPrev={canPrev}
      canNext={canNext}
      hasQuery={hasQuery}
      onSelect={handleSelect}
      onPrev={() => setPage(Math.max(0, page - 1))}
      onNext={() => setPage(page + 1)}
      onPageSize={setPageSize}
      onRetry={refresh}
      onClearSearch={handleClearSearch}
    />
  )

  const preview = (
    <MessagePreview
      key={selectedId ?? 'message'}
      summary={selectedSummary}
      detail={activeDetail}
      headers={activeHeaders}
      loading={detailLoading}
      error={detailError}
      previewKey={previewKey}
      read={selectedSummary?.Read ?? true}
      tab={detailTab}
      source={sourceMode}
      device={device}
      onTabChange={setDetailTab}
      onSourceChange={setSourceMode}
      onDeviceChange={setDevice}
      onToggleRead={handleToggleRead}
      onRequestDelete={handleDeleteSelected}
      onOpenInspector={() => setInspectorOpen(true)}
      inspectorOpen={inspectorOpen}
      onBack={isMobile ? handleBack : undefined}
      onRefresh={handleRefreshDetail}
      onRetry={handleRefreshDetail}
    />
  )

  return (
    <div className="wb-page wb-page-enter flex min-h-0 flex-1 flex-col">
      <header className="wb-page__head">
        <div className="wb-page__heading">
          <h1 className="wb-page__title">Inbox</h1>
          <p className="wb-page__meta" aria-live="polite">
            {scopeName} · {listMeta}
          </p>
        </div>

        <div className="wb-page__actions">
          <Button asChild variant="outline" size="sm">
            <a href={MAILPIT_UI_URL} target="_blank" rel="noreferrer">
              <ExternalLink className="size-3.5" />
              Abrir Mailpit
            </a>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                Acciones
                <ChevronDown className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem
                disabled={busy || unread === 0}
                onSelect={() => void handleMarkAllRead()}
              >
                <CheckCheck />
                Marcar todo como leído
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={busy || matchingCount === 0}
                onSelect={openBulkDelete}
              >
                <Trash2 />
                Eliminar {matchingCount > 0 ? matchingCount : ''} mensaje
                {matchingCount === 1 ? '' : 's'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="outline"
            size="icon-sm"
            aria-label="Actualizar bandeja"
            title="Actualizar bandeja"
            disabled={loading}
            onClick={refresh}
          >
            <RefreshCw className={loading ? 'animate-spin' : undefined} />
          </Button>
        </div>
      </header>

      {isMobile && selectedId ? null : (
        <InboxToolbar
          scopeName={scopeName}
          query={query}
          onQueryChange={setQuery}
          searchRef={searchRef}
        />
      )}

      {isMobile ? (
        <div
          key={selectedId ? 'detail' : 'list'}
          data-direction={selectedId ? 'forward' : 'back'}
          className="wb-screen-enter flex min-h-0 flex-1 flex-col"
        >
          {selectedId ? preview : list}
        </div>
      ) : (
        <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
          <ResizablePanel defaultSize="32" minSize="24" className="wb-inbox-panel">
            {list}
          </ResizablePanel>
          <ResizableHandle withHandle className="wb-split-handle" />
          <ResizablePanel defaultSize="68" minSize="40" className="wb-inbox-panel">
            {preview}
          </ResizablePanel>
        </ResizablePanelGroup>
      )}

      <Sheet open={inspectorOpen} onOpenChange={setInspectorOpen}>
        <SheetContent side="right" className="w-full p-0 sm:max-w-md">
          {selectedSummary ? (
            <MessageInspector summary={selectedSummary} detail={activeDetail} />
          ) : null}
        </SheetContent>
      </Sheet>

      {confirm ? (
        <ConfirmDialog
          title={
            confirm.kind === 'message'
              ? 'Eliminar mensaje'
              : `Eliminar ${confirm.count} ${pluralize(confirm.count, 'mensaje', 'mensajes')}`
          }
          confirmLabel={
            confirm.kind === 'message'
              ? 'Eliminar'
              : `Eliminar ${confirm.count} ${pluralize(confirm.count, 'mensaje', 'mensajes')}`
          }
          tone="destructive"
          busy={busy}
          confirmPhrase={confirm.kind === 'bulk' ? 'eliminar' : undefined}
          onClose={closeConfirm}
          onConfirm={() => void handleConfirmDelete()}
        >
          {confirm.kind === 'message' ? (
            <p>
              Se eliminará <strong>{confirm.subject}</strong> de Mailpit. Esta acción no se puede
              deshacer.
            </p>
          ) : (
            <div className="space-y-3">
              <p>
                Se eliminarán estos mensajes de Mailpit. Esta acción no se puede deshacer: también
                se eliminarán los adjuntos y el .eml.
              </p>
              <p className="font-mono text-xs text-muted-foreground">{confirm.scope}</p>
              <p className="font-mono text-xs">
                {confirm.count} {pluralize(confirm.count, 'mensaje', 'mensajes')} ·{' '}
                {confirm.unread} sin leer
              </p>
            </div>
          )}
        </ConfirmDialog>
      ) : null}
    </div>
  )
}
