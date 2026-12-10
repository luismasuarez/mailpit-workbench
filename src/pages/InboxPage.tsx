import { useCallback, useEffect, useRef, useState } from 'react'
import { InboxList } from '../components/InboxList'
import { MessageInspector } from '../components/MessageInspector'
import { MessagePreview } from '../components/MessagePreview'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Toast, type ToastState } from '../components/Toast'
import { Icon } from '../components/ds/Icon'
import { InboxToolbar } from '../features/inbox/InboxToolbar'
import { useInbox } from '../features/inbox/useInbox'
import {
  deleteAllMessages,
  deleteMessages,
  mailpitMessageUrl,
  markAllRead,
  MAILPIT_UI_URL,
} from '../lib/mailpit'
import {
  addressLine,
  formatFullDate,
  formatRelative,
  formatSize,
  pluralize,
} from '../lib/format'
import '../features/inbox/inbox.css'

export interface InboxPageProps {
  projectName: string
  projectSlug: string
  smtpAddress: string
  onUnreadChange: (count: number) => void
}

type ConfirmState =
  | { kind: 'message'; id: string; subject: string }
  | {
      kind: 'bulk'
      ids: string[]
      count: number
      unread: number
      scope: string
    }

export function InboxPage({
  projectName,
  projectSlug,
  smtpAddress,
  onUnreadChange,
}: InboxPageProps) {
  const inbox = useInbox()
  const {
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

  const [toast, setToast] = useState<ToastState | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [busy, setBusy] = useState(false)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const [previewKey, setPreviewKey] = useState(0)

  const searchRef = useRef<HTMLInputElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const inspectorButtonRef = useRef<HTMLButtonElement>(null)
  const toastTimer = useRef<number | null>(null)
  const openedRef = useRef<string | null>(null)

  useEffect(() => {
    onUnreadChange(globalUnread)
  }, [globalUnread, onUnreadChange])

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh()
    }, 4000)
    return () => window.clearInterval(interval)
  }, [refresh])

  useEffect(() => {
    if (!menuOpen) return

    const onPointerDown = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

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

  // Opening an unread message marks it read and offers undo, as DESIGN.md requires.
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
    // oxlint-disable-next-line react/set-state-in-effect -- feedback after auto-read
    showToast('Marcado como leído', 'success', 'Deshacer', () => {
      markRead(selectedId, false)
    })
  }, [selectedId, messages, markRead, showToast])

  const closeInspector = useCallback(() => {
    setInspectorOpen(false)
    window.requestAnimationFrame(() => inspectorButtonRef.current?.focus())
  }, [])

  const toggleInspector = useCallback(() => {
    if (inspectorOpen) {
      closeInspector()
      return
    }
    setInspectorOpen(true)
    window.requestAnimationFrame(() => {
      document.getElementById('message-inspector-close')?.focus()
    })
  }, [inspectorOpen, closeInspector])

  const handleToggleRead = useCallback(() => {
    if (!selectedSummary) return
    const nextRead = !selectedSummary.Read
    openedRef.current = selectedSummary.ID
    markRead(selectedSummary.ID, nextRead)
    showToast(
      nextRead ? 'Marcado como leído' : 'Marcado como no leído',
      'success',
      'Deshacer',
      () => {
        markRead(selectedSummary.ID, !nextRead)
      },
    )
  }, [selectedSummary, markRead, showToast])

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

  const unreadInScope = hasQuery ? unread : globalUnread
  const scopeLabel = hasQuery
    ? `Búsqueda: “${query.trim()}”`
    : 'Todos los mensajes'

  const handleMarkAllRead = useCallback(async () => {
    setMenuOpen(false)
    if (busy || unreadInScope === 0) return

    setBusy(true)
    try {
      await markAllRead(true, hasQuery ? searchQuery : undefined)
      setInspectorOpen(false)
      clearSelection()
      refresh()
      showToast(
        unreadInScope === 1
          ? '1 mensaje marcado como leído'
          : `${unreadInScope} mensajes marcados como leídos`,
      )
    } catch (cause) {
      showToast(
        cause instanceof Error ? cause.message : 'No se pudieron marcar los mensajes.',
        'error',
      )
    } finally {
      setBusy(false)
    }
  }, [busy, unreadInScope, hasQuery, searchQuery, clearSelection, refresh, showToast])

  const openBulkDelete = useCallback(() => {
    setMenuOpen(false)
    if (busy || matchingCount === 0) return

    const ids = hasQuery ? messages.map((message) => message.ID) : []
    const count = hasQuery ? messages.length : matchingCount
    if (count === 0) return

    setConfirm({
      kind: 'bulk',
      ids,
      count,
      unread: hasQuery ? unread : globalUnread,
      scope: scopeLabel,
    })
  }, [busy, matchingCount, hasQuery, messages, unread, globalUnread, scopeLabel])

  const handleDeleteSelected = useCallback(() => {
    setMenuOpen(false)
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
        showToast('Mensaje eliminado.')
      } else if (confirm.ids.length > 0) {
        await deleteMessages(confirm.ids)
        showToast(
          confirm.count === 1
            ? '1 mensaje eliminado.'
            : `${confirm.count} mensajes eliminados.`,
        )
      } else {
        await deleteAllMessages()
        showToast(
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
      showToast(
        cause instanceof Error ? cause.message : 'No se pudo eliminar.',
        'error',
      )
    } finally {
      setBusy(false)
    }
  }, [confirm, busy, showToast, clearSelection, refresh])

  // Keyboard shortcuts from DESIGN.md: j/k, u, r, /, Escape.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (confirm || menuOpen) return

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
          closeInspector()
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
        if (selectedId) {
          handleBack()
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => searchRef.current?.focus())
          })
        } else {
          searchRef.current?.focus()
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    confirm,
    menuOpen,
    inspectorOpen,
    selectedId,
    selectedSummary,
    visible,
    select,
    closeInspector,
    handleBack,
    handleToggleRead,
    refresh,
  ])

  // The hook keeps the previous detail while the next one loads; never render
  // a message that does not belong to the current selection.
  const isDetail = Boolean(selectedId)
  const activeDetail = detail && detail.ID === selectedId ? detail : null
  const activeHeaders = activeDetail ? headers : null
  const detailSubject =
    activeDetail?.Subject ?? selectedSummary?.Subject ?? (detailError ? 'Mensaje no disponible' : '(sin asunto)')
  const detailFrom = activeDetail?.From ?? selectedSummary?.From
  const detailDate = activeDetail?.Date ?? selectedSummary?.Created
  const detailSize = activeDetail?.Size ?? selectedSummary?.Size ?? 0
  const detailMeta = detailError
    ? 'No se pudo cargar el mensaje'
    : [
        detailFrom ? addressLine([detailFrom]) : '',
        detailDate ? formatFullDate(detailDate) : '',
        detailSize ? formatSize(detailSize) : '',
      ]
        .filter(Boolean)
        .join(' · ') || 'Cargando mensaje…'

  const listMeta = `${matchingCount} ${pluralize(matchingCount, 'mensaje', 'mensajes')} · ${unread} sin leer${
    lastReceived ? ` · último ${formatRelative(lastReceived)}` : ''
  }`

  return (
    <div className="wb-page wb-page-enter">
      <header className="wb-page__head">
        {isDetail ? (
          <div className="wb-page__lead">
            <button
              type="button"
              className="wb-icon-btn"
              data-variant="outline"
              aria-label="Volver a la bandeja"
              title="Volver a la bandeja"
              onClick={handleBack}
            >
              <Icon name="arrow-left" size={16} />
            </button>
            <div className="wb-page__heading">
              <h1 className="wb-page__title wb-page__title--detail" title={detailSubject}>
                {detailSubject}
              </h1>
              <p className="wb-page__meta">{detailMeta}</p>
            </div>
          </div>
        ) : (
          <div className="wb-page__heading">
            <h1 className="wb-page__title">Inbox</h1>
            <p className="wb-page__meta" aria-live="polite">
              {listMeta}
            </p>
          </div>
        )}

        <div className="wb-page__actions">
          {isDetail ? (
            <button
              ref={inspectorButtonRef}
              type="button"
              className="wb-btn wb-btn--secondary"
              data-active={inspectorOpen ? 'true' : undefined}
              aria-expanded={inspectorOpen}
              aria-controls="message-inspector"
              disabled={!selectedSummary}
              onClick={toggleInspector}
            >
              <Icon name="eye" size={15} />
              Inspector
            </button>
          ) : null}

          <a
            className="wb-btn wb-btn--secondary"
            href={isDetail && selectedId ? mailpitMessageUrl(selectedId) : MAILPIT_UI_URL}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="external" size={15} />
            {isDetail ? 'Abrir en Mailpit' : 'Abrir Mailpit'}
          </a>

          <div className="wb-menu" ref={menuRef}>
            <button
              type="button"
              className="wb-btn wb-btn--secondary"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => {
                setInspectorOpen(false)
                setMenuOpen((open) => !open)
              }}
            >
              Acciones
              <Icon name="chevron-down" size={15} />
            </button>

            {menuOpen ? (
              <div className="wb-menu__panel" role="menu" aria-label="Acciones de la bandeja">
                <button
                  type="button"
                  role="menuitem"
                  className="wb-menu__item"
                  disabled={busy || unreadInScope === 0}
                  title={unreadInScope === 0 ? 'No hay mensajes sin leer' : undefined}
                  onClick={() => void handleMarkAllRead()}
                >
                  <Icon name="check" size={15} />
                  Marcar todo como leído
                </button>

                {selectedSummary ? (
                  <button
                    type="button"
                    role="menuitem"
                    className="wb-menu__item wb-menu__item--danger"
                    disabled={busy}
                    onClick={handleDeleteSelected}
                  >
                    <Icon name="trash" size={15} />
                    Eliminar mensaje seleccionado
                  </button>
                ) : null}

                <div className="wb-menu__divider" />

                <button
                  type="button"
                  role="menuitem"
                  className="wb-menu__item wb-menu__item--danger"
                  disabled={busy || matchingCount === 0}
                  onClick={openBulkDelete}
                >
                  <Icon name="trash" size={15} />
                  Eliminar todo
                </button>
              </div>
            ) : null}
          </div>

          {isDetail ? null : (
            <button
              type="button"
              className="wb-icon-btn"
              data-variant="outline"
              aria-label="Actualizar bandeja"
              title="Actualizar bandeja"
              disabled={loading}
              onClick={refresh}
            >
              <Icon name="refresh" size={16} />
            </button>
          )}
        </div>
      </header>

      {isDetail ? null : (
        <InboxToolbar
          projectName={projectName}
          query={query}
          onQueryChange={setQuery}
          searchRef={searchRef}
        />
      )}

      <div className="wb-inbox" data-view={isDetail ? 'detail' : 'list'}>
        {isDetail ? (
          <>
            <MessagePreview
              key={selectedId ?? 'message'}
              summary={selectedSummary}
              detail={activeDetail}
              headers={activeHeaders}
              loading={detailLoading}
              error={detailError}
              previewKey={previewKey}
              onRefresh={handleRefreshDetail}
              onRetry={handleRefreshDetail}
            />

            <button
              type="button"
              className="wb-inspector-scrim"
              data-open={inspectorOpen ? 'true' : undefined}
              aria-label="Cerrar inspector"
              tabIndex={-1}
              onClick={closeInspector}
            />

            <div
              className="wb-inspector-drawer"
              data-open={inspectorOpen ? 'true' : undefined}
              aria-hidden={!inspectorOpen}
            >
              {selectedSummary ? (
                <MessageInspector
                  summary={selectedSummary}
                  detail={activeDetail}
                  read={selectedSummary.Read}
                  onClose={closeInspector}
                  onToggleRead={handleToggleRead}
                />
              ) : null}
            </div>
          </>
        ) : (
          <InboxList
            messages={visible}
            total={matchingCount}
            selectedId={selectedId}
            loading={loading}
            error={error}
            projectSlug={projectSlug}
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
        )}
      </div>

      {toast ? <Toast toast={toast} onDismiss={() => setToast(null)} /> : null}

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
          confirmPhrase={confirm.kind === 'bulk' ? 'eliminar' : undefined}
          busy={busy}
          onClose={closeConfirm}
          onConfirm={() => void handleConfirmDelete()}
        >
          {confirm.kind === 'message' ? (
            <p>
              Se eliminará <strong>{confirm.subject}</strong> de Mailpit. Esta acción no se puede
              deshacer.
            </p>
          ) : (
            <div className="wb-confirm">
              <p>
                Se eliminarán de Mailpit. Esta acción no se puede deshacer: también se eliminarán
                los adjuntos y el .eml.
              </p>
              <div className="wb-confirm__scope">
                <span className="wb-active-chip">Proyecto: {projectName}</span>
                <span className="wb-active-chip">{confirm.scope}</span>
              </div>
              <p className="wb-mono wb-confirm__count">
                {confirm.count} {pluralize(confirm.count, 'mensaje', 'mensajes')} ·{' '}
                {confirm.unread} sin leer
              </p>
            </div>
          )}
        </ConfirmDialog>
      ) : null}

      <span className="visually-hidden" aria-live="polite">
        {isDetail ? `Mensaje abierto: ${detailSubject}` : ''}
      </span>
    </div>
  )
}
