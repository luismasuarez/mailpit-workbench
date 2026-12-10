import { useState } from 'react'
import type {
  MailpitHeaders,
  MailpitMessageDetail,
  MailpitMessageSummary,
} from '../lib/mailpit'
import {
  attachmentUrl,
  mailpitMessageUrl,
  previewUrl,
  rawUrl,
} from '../lib/mailpit'
import {
  addressLine,
  addressName,
  formatFullDate,
  formatSize,
  pluralize,
} from '../lib/format'
import { Icon } from './ds/Icon'

type DetailTab = 'preview' | 'headers' | 'attachments'

export interface MessageViewProps {
  summary: MailpitMessageSummary | null
  detail: MailpitMessageDetail | null
  headers: MailpitHeaders | null
  read: boolean
  loading: boolean
  error: string | null
  previewKey: number
  onBack: () => void
  onRefresh: () => void
  onToggleRead: () => void
  onDelete: () => void
  onRetry: () => void
}

export function MessageView({
  summary,
  detail,
  headers,
  read,
  loading,
  error,
  previewKey,
  onBack,
  onRefresh,
  onToggleRead,
  onDelete,
  onRetry,
}: MessageViewProps) {
  const [tab, setTab] = useState<DetailTab>('preview')
  const [showInspector, setShowInspector] = useState(false)
  const messageId = detail?.ID ?? summary?.ID ?? null

  if (!messageId) {
    return (
      <section className="detail-panel" aria-label="Mensaje">
        <div className="detail-empty">
          <div className="detail-empty__icon">
            <Icon name="mail" size={22} />
          </div>
          <h2>Selecciona un mensaje</h2>
          <p>Elige un correo de la lista para ver su contenido, headers y adjuntos.</p>
        </div>
      </section>
    )
  }

  const subject = detail?.Subject ?? summary?.Subject ?? '(sin asunto)'
  const from = detail?.From ?? summary?.From
  const to = detail?.To ?? summary?.To ?? []
  const cc = detail?.Cc ?? summary?.Cc ?? []
  const date = detail?.Date ?? summary?.Created
  const tags = detail?.Tags ?? summary?.Tags ?? []
  const size = detail?.Size ?? summary?.Size ?? 0
  const messageID = detail?.MessageID ?? summary?.MessageID ?? ''
  const attachments = detail?.Attachments ?? []
  const inline = detail?.Inline ?? []

  return (
    <section className="detail-panel" aria-label={`Mensaje: ${subject}`}>
      <header className="detail-header">
        <div className="detail-header__top">
          <button
            type="button"
            className="button button--icon detail-back"
            onClick={onBack}
            aria-label="Volver a la bandeja"
          >
            <Icon name="chevron-left" size={16} />
          </button>
          <h1 className="detail-subject">{subject}</h1>
          <div className="detail-actions">
            <button
              type="button"
              className="button button--ghost button--small inspector-toggle"
              aria-expanded={showInspector}
              aria-controls="message-inspector"
              onClick={() => setShowInspector((current) => !current)}
            >
              <Icon name="eye" size={14} />
              Detalles
            </button>
            <button
              type="button"
              className="button button--ghost button--small"
              onClick={onToggleRead}
            >
              <Icon name={read ? 'mail-open' : 'mail'} size={14} />
              {read ? 'Marcar no leído' : 'Marcar leído'}
            </button>
            <button
              type="button"
              className="button button--ghost button--small button--danger-text"
              onClick={onDelete}
            >
              <Icon name="trash" size={14} />
              Eliminar
            </button>
          </div>
        </div>

        <div className="detail-meta">
          <span>
            De <strong>{addressName(from)}</strong>{' '}
            <span className="mono">{from?.Address}</span>
          </span>
          <span>
            Para <strong>{addressLine(to)}</strong>
          </span>
          <span>{formatFullDate(date)}</span>
          <span className="mono">{formatSize(size)}</span>
        </div>

        {tags.length > 0 ? (
          <div className="detail-tags">
            {tags.map((tag) => (
              <span className="tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </header>

      <div className="tabs" role="tablist" aria-label="Contenido del mensaje">
        <button
          type="button"
          role="tab"
          className={`tab${tab === 'preview' ? ' tab--active' : ''}`}
          aria-selected={tab === 'preview'}
          onClick={() => setTab('preview')}
        >
          Vista previa
        </button>
        <button
          type="button"
          role="tab"
          className={`tab${tab === 'headers' ? ' tab--active' : ''}`}
          aria-selected={tab === 'headers'}
          onClick={() => setTab('headers')}
        >
          Headers
        </button>
        <button
          type="button"
          role="tab"
          className={`tab${tab === 'attachments' ? ' tab--active' : ''}`}
          aria-selected={tab === 'attachments'}
          onClick={() => setTab('attachments')}
        >
          Adjuntos
          {attachments.length > 0 ? (
            <span className="tab__count">{attachments.length}</span>
          ) : null}
        </button>
      </div>

      {error ? (
        <div className="detail-empty">
          <div className="detail-empty__icon detail-empty__icon--error">
            <Icon name="alert-triangle" size={22} />
          </div>
          <h2>No se pudo abrir el mensaje</h2>
          <p>{error}</p>
          <button type="button" className="button" onClick={onRetry}>
            <Icon name="refresh" size={14} />
            Reintentar
          </button>
        </div>
      ) : loading && !detail ? (
        <div className="detail-loading" role="status" aria-label="Cargando mensaje">
          <div className="skeleton-line skeleton-line--short" />
          <div className="skeleton-line" />
          <div className="skeleton-line skeleton-line--medium" />
          <div className="skeleton-line" />
        </div>
      ) : (
        <div className="detail-body">
          <div className="detail-main">
            {tab === 'preview' ? (
              <>
                <div className="preview-toolbar">
                  <div className="preview-toolbar__group">
                    <span className="label">Render de Mailpit</span>
                  </div>
                  <div className="preview-toolbar__group">
                    <button
                      type="button"
                      className="button button--ghost button--small"
                      onClick={onRefresh}
                    >
                      <Icon name="refresh" size={14} />
                      Actualizar
                    </button>
                    <a
                      className="button button--ghost button--small"
                      href={mailpitMessageUrl(messageId)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Icon name="external" size={14} />
                      Abrir en Mailpit
                    </a>
                    <a
                      className="button button--ghost button--small"
                      href={rawUrl(messageId)}
                      download
                    >
                      <Icon name="download" size={14} />
                      .eml
                    </a>
                  </div>
                </div>
                <div className="mail-well">
                  <iframe
                    key={`${messageId}-${previewKey}`}
                    className="mail-frame"
                    title={`Vista previa de ${subject}`}
                    src={previewUrl(messageId)}
                    sandbox="allow-popups"
                  />
                </div>
              </>
            ) : null}

            {tab === 'headers' ? (
              <div className="headers-view">
                {headers ? (
                  <table className="headers-table">
                    <tbody>
                      {Object.entries(headers).map(([name, values]) => (
                        <tr key={name}>
                          <th scope="row">{name}</th>
                          <td>{values.join(', ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="muted">Cargando headers…</p>
                )}
              </div>
            ) : null}

            {tab === 'attachments' ? (
              <div className="attachments-view">
                {attachments.length === 0 ? (
                  <div className="list-state">
                    <div className="list-state__icon">
                      <Icon name="paperclip" size={20} />
                    </div>
                    <h2>Sin adjuntos</h2>
                    <p>Este mensaje no incluye archivos adjuntos.</p>
                  </div>
                ) : (
                  <ul className="attachments-list">
                    {attachments.map((attachment) => (
                      <li className="attachment-row" key={attachment.PartID}>
                        <Icon name="file" size={18} />
                        <div className="attachment-row__info">
                          <div className="attachment-row__name">
                            {attachment.FileName || 'Adjunto'}
                          </div>
                          <div className="attachment-row__meta">
                            {attachment.ContentType} · {formatSize(attachment.Size)}
                          </div>
                        </div>
                        <a
                          className="button button--small"
                          href={attachmentUrl(messageId, attachment.PartID)}
                          download
                        >
                          <Icon name="download" size={14} />
                          Descargar
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          <aside
            id="message-inspector"
            className={`inspector${showInspector ? ' inspector--open' : ''}`}
            aria-label="Detalles del mensaje"
          >
            <section className="inspector-section">
              <p className="label">Remitente</p>
              <p className="value">
                {addressName(from)}
                <br />
                <span className="mono">{from?.Address}</span>
              </p>
            </section>
            <section className="inspector-section">
              <p className="label">Destinatarios</p>
              <p className="value">{addressLine(to)}</p>
            </section>
            {cc.length > 0 ? (
              <section className="inspector-section">
                <p className="label">Cc</p>
                <p className="value">{addressLine(cc)}</p>
              </section>
            ) : null}
            <section className="inspector-section">
              <p className="label">Fecha</p>
              <p className="value">{formatFullDate(date)}</p>
            </section>
            <section className="inspector-section">
              <p className="label">Tamaño</p>
              <p className="value mono">{formatSize(size)}</p>
            </section>
            <section className="inspector-section">
              <p className="label">Message-ID</p>
              <p className="value mono">{messageID || '—'}</p>
            </section>
            <section className="inspector-section">
              <p className="label">Adjuntos</p>
              <p className="value">
                {attachments.length}{' '}
                {pluralize(attachments.length, 'archivo', 'archivos')}
                {inline.length > 0 ? ` · ${inline.length} inline` : ''}
              </p>
            </section>
            <section className="inspector-section">
              <p className="label">Tags</p>
              {tags.length > 0 ? (
                <div className="detail-tags">
                  {tags.map((tag) => (
                    <span className="tag" key={tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="value">—</p>
              )}
            </section>
          </aside>
        </div>
      )}
    </section>
  )
}
