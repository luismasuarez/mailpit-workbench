import type { MailpitMessageSummary } from '../lib/mailpit'
import { addressName, formatListDate, pluralize } from '../lib/format'
import { Icon } from './ds/Icon'

export type InboxFilter = 'all' | 'unread' | 'attachments'

export interface InboxListProps {
  messages: MailpitMessageSummary[]
  selectedId: string | null
  filter: InboxFilter
  onFilterChange: (filter: InboxFilter) => void
  query: string
  onQueryChange: (value: string) => void
  loading: boolean
  error: string | null
  total: number
  unread: number
  hasMore: boolean
  onLoadMore: () => void
  onSelect: (id: string) => void
  onRetry: () => void
}

const filters: Array<{ id: InboxFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'unread', label: 'Sin leer' },
  { id: 'attachments', label: 'Con adjuntos' },
]

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 7 }, (_, index) => (
        <div className="skeleton-row" key={index}>
          <div className="skeleton-line skeleton-line--short" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line--medium" />
        </div>
      ))}
    </>
  )
}

export function InboxList({
  messages,
  selectedId,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  loading,
  error,
  total,
  unread,
  hasMore,
  onLoadMore,
  onSelect,
  onRetry,
}: InboxListProps) {
  const showEmpty = !loading && messages.length === 0 && !error
  const showError = !loading && messages.length === 0 && error

  return (
    <section className="list-panel" aria-label="Bandeja de entrada">
      <div className="list-toolbar">
        <label className="list-search">
          <Icon name="search" size={14} />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Buscar en Mailpit…"
            aria-label="Buscar mensajes"
          />
          {query ? (
            <button
              type="button"
              className="list-search__clear"
              onClick={() => onQueryChange('')}
              aria-label="Limpiar búsqueda"
            >
              <Icon name="x" size={12} />
            </button>
          ) : null}
        </label>
        <div className="filter-tabs" role="group" aria-label="Filtrar mensajes">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`filter-tab${filter === item.id ? ' filter-tab--active' : ''}`}
              aria-pressed={filter === item.id}
              onClick={() => onFilterChange(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="list-count">
          {total} {pluralize(total, 'mensaje', 'mensajes')}
          {unread > 0 ? ` · ${unread} sin leer` : ''}
        </div>
      </div>

      {error && messages.length > 0 ? (
        <div className="list-banner" role="status">
          <Icon name="alert-triangle" size={14} />
          <span>No se pudo actualizar. Mostrando la última lista.</span>
          <button type="button" className="link-button" onClick={onRetry}>
            Reintentar
          </button>
        </div>
      ) : null}

      <div className="message-list" aria-busy={loading}>
        {loading && messages.length === 0 ? <SkeletonRows /> : null}

        {showEmpty ? (
          <div className="list-state">
            <div className="list-state__icon">
              <Icon name="inbox" size={20} />
            </div>
            <h2>Bandeja vacía</h2>
            <p>Envía un correo a Mailpit y aparecerá aquí automáticamente.</p>
          </div>
        ) : null}

        {showError ? (
          <div className="list-state">
            <div className="list-state__icon list-state__icon--error">
              <Icon name="alert-triangle" size={20} />
            </div>
            <h2>No se pudo conectar con Mailpit</h2>
            <p>{error}</p>
            <button type="button" className="button" onClick={onRetry}>
              <Icon name="refresh" size={14} />
              Reintentar
            </button>
          </div>
        ) : null}

        {messages.map((message) => {
          const subject = message.Subject || '(sin asunto)'
          const selected = message.ID === selectedId
          const tags = message.Tags.slice(0, 2)

          return (
            <button
              key={message.ID}
              type="button"
              className={`message-row${selected ? ' message-row--selected' : ''}${
                message.Read ? '' : ' message-row--unread'
              }`}
              aria-current={selected ? 'true' : undefined}
              onClick={() => onSelect(message.ID)}
            >
              <span className="message-row__top">
                <span className="message-row__from">{addressName(message.From)}</span>
                <span className="message-row__time">{formatListDate(message.Created)}</span>
              </span>
              <span className="message-row__subject">{subject}</span>
              <span className="message-row__snippet">
                {message.Snippet || 'Sin vista previa.'}
              </span>
              <span className="message-row__meta">
                {message.Read ? null : (
                  <span className="unread-dot" role="img" aria-label="Sin leer" />
                )}
                {message.Attachments > 0 ? (
                  <span className="meta-icon" title={`${message.Attachments} adjuntos`}>
                    <Icon name="paperclip" size={12} />
                    {message.Attachments}
                  </span>
                ) : null}
                {tags.map((tag) => (
                  <span className="tag" key={tag} title={tag}>
                    {tag}
                  </span>
                ))}
                {message.Tags.length > tags.length ? (
                  <span className="meta-icon">+{message.Tags.length - tags.length}</span>
                ) : null}
              </span>
            </button>
          )
        })}
      </div>

      {messages.length > 0 ? (
        <footer className="list-footer">
          <span>
            Mostrando {messages.length} de {total}
          </span>
          {hasMore ? (
            <button type="button" className="link-button" onClick={onLoadMore}>
              Cargar más
            </button>
          ) : null}
        </footer>
      ) : null}
    </section>
  )
}
