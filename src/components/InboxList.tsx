import { useState } from 'react'
import type { MailpitMessageSummary } from '../lib/mailpit'
import {
  addressName,
  formatListDate,
  formatSize,
  pluralize,
  projectTag,
} from '../lib/format'
import { PAGE_SIZES } from '../features/inbox/useInbox'
import { Icon } from './ds/Icon'

export interface InboxListProps {
  messages: MailpitMessageSummary[]
  total: number
  selectedId: string | null
  loading: boolean
  error: string | null
  projectSlug: string
  smtpAddress: string
  pageSize: number
  rangeStart: number
  rangeEnd: number
  canPrev: boolean
  canNext: boolean
  hasFilters: boolean
  onSelect: (id: string) => void
  onPrev: () => void
  onNext: () => void
  onPageSize: (size: number) => void
  onRetry: () => void
  onClearFilters: () => void
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 7 }, (_, index) => (
        <div className="wb-skeleton-row" key={index}>
          <div className="wb-skeleton-line wb-skeleton-line--short" />
          <div className="wb-skeleton-line" />
          <div className="wb-skeleton-line wb-skeleton-line--medium" />
        </div>
      ))}
    </>
  )
}

export function InboxList({
  messages,
  total,
  selectedId,
  loading,
  error,
  projectSlug,
  smtpAddress,
  pageSize,
  rangeStart,
  rangeEnd,
  canPrev,
  canNext,
  hasFilters,
  onSelect,
  onPrev,
  onNext,
  onPageSize,
  onRetry,
  onClearFilters,
}: InboxListProps) {
  const [compact, setCompact] = useState(false)
  const showEmpty = !loading && messages.length === 0 && !error
  const showError = !loading && messages.length === 0 && error

  return (
    <section
      className="wb-panel wb-message-list"
      aria-label="Lista de mensajes"
      data-compact={compact ? 'true' : 'false'}
    >
      <header className="wb-panel__header">
        <div className="wb-message-list__title">
          <span className="wb-table-label">Mensajes</span>
          <span className="wb-mono wb-num">{total}</span>
        </div>
        <button
          type="button"
          className="wb-icon-btn"
          aria-label={compact ? 'Usar vista expandida' : 'Usar vista compacta'}
          aria-pressed={compact}
          title={compact ? 'Vista expandida' : 'Vista compacta'}
          onClick={() => setCompact((value) => !value)}
        >
          <Icon name="list" size={16} />
        </button>
      </header>

      {error && messages.length > 0 ? (
        <div className="wb-list-banner" role="status">
          <Icon name="alert-triangle" size={14} />
          <span>No se pudo actualizar. Mostrando la última lista.</span>
          <button type="button" className="wb-link-button" onClick={onRetry}>
            Reintentar
          </button>
        </div>
      ) : null}

      <div
        className="wb-message-list__body"
        role="listbox"
        aria-label="Mensajes"
        aria-busy={loading}
      >
        {loading && messages.length === 0 ? <SkeletonRows /> : null}

        {showEmpty ? (
          <div className="wb-empty">
            <span className="wb-empty__icon">
              <Icon name={hasFilters ? 'search' : 'inbox'} size={20} />
            </span>
            <p className="wb-empty__title">
              {hasFilters ? 'Sin resultados' : 'Bandeja vacía'}
            </p>
            <p className="wb-empty__text">
              {hasFilters ? (
                'Ajusta la búsqueda o limpia los filtros para ver el resto de la bandeja.'
              ) : (
                <>
                  Envía un correo a <span className="wb-mono">{smtpAddress}</span> con el tag{' '}
                  <span className="wb-mono">wb.project.{projectSlug}</span> y aparecerá aquí.
                </>
              )}
            </p>
            {hasFilters ? (
              <button type="button" className="wb-btn wb-btn--secondary" onClick={onClearFilters}>
                Limpiar filtros
              </button>
            ) : null}
          </div>
        ) : null}

        {showError ? (
          <div className="wb-empty">
            <span className="wb-empty__icon" data-tone="error">
              <Icon name="alert-triangle" size={20} />
            </span>
            <p className="wb-empty__title">No se pudo conectar con Mailpit</p>
            <p className="wb-empty__text">{error}</p>
            <button type="button" className="wb-btn wb-btn--secondary" onClick={onRetry}>
              <Icon name="refresh" size={14} />
              Reintentar
            </button>
          </div>
        ) : null}

        {messages.map((message) => {
          const subject = message.Subject || '(sin asunto)'
          const selected = message.ID === selectedId
          const tag = projectTag(message.Tags)

          return (
            <button
              key={message.ID}
              type="button"
              role="option"
              aria-selected={selected}
              className="wb-message-row"
              data-message-id={message.ID}
              data-selected={selected ? 'true' : undefined}
              data-read={message.Read ? 'true' : 'false'}
              onClick={() => onSelect(message.ID)}
            >
              <span className="wb-message-row__top">
                <span className="wb-message-row__sender">
                  {message.Read ? null : (
                    <>
                      <span className="wb-unread-dot" aria-hidden="true" />
                      <span className="visually-hidden">sin leer</span>
                    </>
                  )}
                  <span className="wb-message-row__name">{addressName(message.From)}</span>
                </span>
                <span className="wb-message-row__meta">
                  {message.Attachments > 0 ? (
                    <Icon
                      name="paperclip"
                      size={12}
                      aria-label={`${message.Attachments} ${pluralize(message.Attachments, 'adjunto', 'adjuntos')}`}
                    />
                  ) : null}
                  <span>{formatSize(message.Size)}</span>
                  <span>{formatListDate(message.Created)}</span>
                </span>
              </span>

              <span className="wb-message-row__subject">{subject}</span>

              <span className="wb-message-row__bottom">
                <span className="wb-message-row__snippet">
                  {message.Snippet || 'Sin vista previa.'}
                </span>
                {tag ? (
                  <span
                    className="wb-message-row__tag wb-mono"
                    aria-label={`Etiqueta de proyecto: ${tag}`}
                  >
                    {tag}
                  </span>
                ) : (
                  <span className="wb-message-row__unassigned">
                    <Icon name="alert-triangle" size={12} aria-hidden="true" />
                    <span>Sin proyecto</span>
                  </span>
                )}
              </span>
            </button>
          )
        })}
      </div>

      <footer className="wb-panel__footer wb-message-list__footer">
        <span className="wb-mono wb-num">
          {rangeStart}–{rangeEnd} de {total}
        </span>

        <div className="wb-message-list__pagination">
          <label className="wb-page-size">
            <span className="visually-hidden">Mensajes por página</span>
            <select
              value={pageSize}
              aria-label="Mensajes por página"
              onChange={(event) => onPageSize(Number(event.target.value))}
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} por página
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="wb-icon-btn"
            aria-label="Página anterior"
            disabled={!canPrev}
            onClick={onPrev}
          >
            <Icon name="chevron-left" size={16} />
          </button>
          <button
            type="button"
            className="wb-icon-btn"
            aria-label="Página siguiente"
            disabled={!canNext}
            onClick={onNext}
          >
            <Icon name="chevron-right" size={16} />
          </button>
        </div>
      </footer>
    </section>
  )
}
