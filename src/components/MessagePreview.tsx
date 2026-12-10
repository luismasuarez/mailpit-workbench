import { useState } from 'react'
import type {
  MailpitAttachment,
  MailpitHeaders,
  MailpitMessageDetail,
  MailpitMessageSummary,
} from '../lib/mailpit'
import { attachmentUrl, mailpitMessageUrl, previewUrl } from '../lib/mailpit'
import { formatSize } from '../lib/format'
import { Icon } from './ds/Icon'

type DetailTab = 'preview' | 'headers' | 'checks' | 'attachments'
type SourceMode = 'rendered' | 'html' | 'text'
type Device = 'desktop' | 'tablet' | 'mobile'

export interface MessagePreviewProps {
  summary: MailpitMessageSummary | null
  detail: MailpitMessageDetail | null
  headers: MailpitHeaders | null
  loading: boolean
  error: string | null
  previewKey: number
  inspectorOpen: boolean
  onToggleInspector: () => void
  onBack: () => void
  onRefresh: () => void
  onRetry: () => void
}

function AttachmentRow({
  attachment,
  messageId,
}: {
  attachment: MailpitAttachment
  messageId: string
}) {
  return (
    <li className="wb-attachment-row">
      <Icon name="file" size={16} />
      <span className="wb-attachment-row__info">
        <span className="wb-attachment-row__name">
          {attachment.FileName || 'Adjunto'}
        </span>
        <span className="wb-mono wb-attachment-row__meta">
          {attachment.ContentType} · {formatSize(attachment.Size)}
        </span>
      </span>
      <a
        className="wb-btn wb-btn--small"
        href={attachmentUrl(messageId, attachment.PartID)}
        download
      >
        <Icon name="download" size={14} />
        Descargar
      </a>
    </li>
  )
}

export function MessagePreview({
  summary,
  detail,
  headers,
  loading,
  error,
  previewKey,
  inspectorOpen,
  onToggleInspector,
  onBack,
  onRefresh,
  onRetry,
}: MessagePreviewProps) {
  const [tab, setTab] = useState<DetailTab>('preview')
  const [source, setSource] = useState<SourceMode>('rendered')
  const [device, setDevice] = useState<Device>('desktop')

  const messageId = detail?.ID ?? summary?.ID ?? null
  const subject = detail?.Subject ?? summary?.Subject ?? '(sin asunto)'

  if (!messageId) {
    return (
      <section className="wb-panel wb-preview" aria-label="Vista previa del mensaje">
        {error ? (
          <div className="wb-empty wb-empty--panel">
            <span className="wb-empty__icon" data-tone="error">
              <Icon name="alert-triangle" size={22} />
            </span>
            <p className="wb-empty__title">No se pudo abrir el mensaje</p>
            <p className="wb-empty__text">{error}</p>
            <button type="button" className="wb-btn wb-btn--secondary" onClick={onRetry}>
              <Icon name="refresh" size={14} />
              Reintentar
            </button>
          </div>
        ) : loading ? (
          <div className="wb-preview__loading" role="status" aria-label="Cargando mensaje">
            <div className="wb-skeleton-line wb-skeleton-line--short" />
            <div className="wb-skeleton-line" />
            <div className="wb-skeleton-line wb-skeleton-line--medium" />
            <div className="wb-skeleton-line" />
          </div>
        ) : (
          <div className="wb-empty wb-empty--panel">
            <span className="wb-empty__icon">
              <Icon name="mail" size={22} />
            </span>
            <p className="wb-empty__title">Selecciona un mensaje</p>
            <p className="wb-empty__text">
              Elige un correo de la lista para ver su contenido, headers y adjuntos.
            </p>
            <p className="wb-empty__hint wb-mono">j/k para navegar · Enter para abrir</p>
          </div>
        )}
      </section>
    )
  }

  const attachments = detail?.Attachments ?? []
  const headerEntries = headers ? Object.entries(headers) : []
  const headerText = headerEntries
    .map(([name, values]) => `${name}: ${values.join(', ')}`)
    .join('\n')

  const selectSource = (next: SourceMode) => {
    setSource(next)
    setTab('preview')
  }

  const previewBody = () => {
    if (loading && !detail) {
      return (
        <div className="wb-preview__loading" role="status" aria-label="Cargando mensaje">
          <div className="wb-skeleton-line wb-skeleton-line--short" />
          <div className="wb-skeleton-line" />
          <div className="wb-skeleton-line wb-skeleton-line--medium" />
          <div className="wb-skeleton-line" />
        </div>
      )
    }

    if (error && !detail) {
      return (
        <div className="wb-empty wb-empty--panel">
          <span className="wb-empty__icon" data-tone="error">
            <Icon name="alert-triangle" size={22} />
          </span>
          <p className="wb-empty__title">No se pudo abrir el mensaje</p>
          <p className="wb-empty__text">{error}</p>
          <button type="button" className="wb-btn wb-btn--secondary" onClick={onRetry}>
            <Icon name="refresh" size={14} />
            Reintentar
          </button>
        </div>
      )
    }

    if (source === 'rendered') {
      return (
        <div className="wb-mail-shell" data-device={device}>
          <iframe
            key={`${messageId}-${previewKey}`}
            className="wb-mail-frame"
            title={`Vista previa del correo ${subject}`}
            src={previewUrl(messageId)}
            sandbox="allow-popups"
          />
        </div>
      )
    }

    const content =
      source === 'html' ? detail?.HTML ?? '' : detail?.Text ?? ''
    return (
      <div className="wb-mail-shell" data-device={device}>
        <pre className="wb-source">
          {content.trim() || `Sin contenido ${source === 'html' ? 'HTML' : 'de texto'}.`}
        </pre>
      </div>
    )
  }

  return (
    <section className="wb-panel wb-preview" aria-label={`Vista previa del mensaje: ${subject}`}>
      <header className="wb-preview__toolbar">
        <div className="wb-preview__tabs" role="tablist" aria-label="Modo de inspección">
          <button
            type="button"
            role="tab"
            className="wb-preview__tab"
            aria-selected={tab === 'preview'}
            onClick={() => setTab('preview')}
          >
            Vista previa
          </button>
          <button
            type="button"
            role="tab"
            className="wb-preview__tab"
            aria-selected={tab === 'headers'}
            onClick={() => setTab('headers')}
          >
            Headers
          </button>
          <button
            type="button"
            role="tab"
            className="wb-preview__tab"
            aria-selected={tab === 'checks'}
            onClick={() => setTab('checks')}
          >
            Checks
            <span className="wb-mono wb-tab-count">0</span>
          </button>
          <button
            type="button"
            role="tab"
            className="wb-preview__tab"
            aria-selected={tab === 'attachments'}
            onClick={() => setTab('attachments')}
          >
            Adjuntos
            <span className="wb-mono wb-tab-count">{attachments.length}</span>
          </button>
        </div>

        <div className="wb-preview__controls">
          <button
            type="button"
            className="wb-icon-btn wb-preview__back"
            aria-label="Volver a la bandeja"
            onClick={onBack}
          >
            <Icon name="arrow-left" size={16} />
          </button>

          <button
            type="button"
            className="wb-btn wb-btn--ghost wb-btn--small wb-inspector-toggle"
            aria-expanded={inspectorOpen}
            aria-controls="message-inspector"
            onClick={onToggleInspector}
          >
            <Icon name="eye" size={14} />
            Detalles
          </button>

          <label className="wb-source-select">
            <span className="visually-hidden">Fuente del mensaje</span>
            <select
              value={source}
              aria-label="Fuente del mensaje"
              onChange={(event) => selectSource(event.target.value as SourceMode)}
            >
              <option value="rendered">Fuente: Renderizado</option>
              <option value="html">Fuente: HTML</option>
              <option value="text">Fuente: Texto</option>
            </select>
            <Icon name="chevron-down" size={14} aria-hidden="true" />
          </label>

          <div className="wb-segment" role="group" aria-label="Ancho de la vista previa">
            <button
              type="button"
              aria-label="Vista móvil"
              aria-pressed={device === 'mobile'}
              onClick={() => setDevice('mobile')}
            >
              <Icon name="smartphone" size={16} />
            </button>
            <button
              type="button"
              aria-label="Vista tablet"
              aria-pressed={device === 'tablet'}
              onClick={() => setDevice('tablet')}
            >
              <Icon name="tablet" size={16} />
            </button>
            <button
              type="button"
              aria-label="Vista escritorio"
              aria-pressed={device === 'desktop'}
              onClick={() => setDevice('desktop')}
            >
              <Icon name="monitor" size={16} />
            </button>
          </div>

          <span className="wb-preview__zoom wb-mono">100 %</span>

          <button
            type="button"
            className="wb-icon-btn"
            aria-label="Actualizar vista previa"
            title="Actualizar vista previa"
            onClick={onRefresh}
          >
            <Icon name="refresh" size={14} />
          </button>
          <a
            className="wb-icon-btn"
            href={mailpitMessageUrl(messageId)}
            target="_blank"
            rel="noreferrer"
            aria-label="Abrir en Mailpit"
            title="Abrir en Mailpit"
          >
            <Icon name="external" size={14} />
          </a>
        </div>
      </header>

      {tab === 'preview' ? (
        <>
          <p className="wb-preview__note wb-mono">
            Preview en sandbox · imágenes remotas bloqueadas
          </p>
          <div className="wb-preview__well">{previewBody()}</div>
        </>
      ) : null}

      {tab === 'headers' ? (
        <div className="wb-preview__body">
          {headerText ? (
            <pre className="wb-headers">{headerText}</pre>
          ) : (
            <p className="wb-muted">Cargando headers…</p>
          )}
        </div>
      ) : null}

      {tab === 'checks' ? (
        <div className="wb-preview__body">
          <div className="wb-checks-card">
            <span className="wb-empty__icon">
              <Icon name="shield-check" size={20} />
            </span>
            <p className="wb-empty__title">Checks disponibles en S6</p>
            <p className="wb-empty__text">
              Los análisis HTML Check y Link Check se activan en el hito S6. Hasta entonces se
              muestran como no disponibles, nunca como PASS.
            </p>
            <dl className="wb-check-list">
              <div>
                <dt>HTML</dt>
                <dd>S6</dd>
              </div>
              <div>
                <dt>Links</dt>
                <dd>S6</dd>
              </div>
              <div>
                <dt>Spam</dt>
                <dd>No disponible</dd>
              </div>
            </dl>
          </div>
        </div>
      ) : null}

      {tab === 'attachments' ? (
        <div className="wb-preview__body">
          {attachments.length === 0 ? (
            <div className="wb-empty wb-empty--panel">
              <span className="wb-empty__icon">
                <Icon name="paperclip" size={20} />
              </span>
              <p className="wb-empty__title">Sin adjuntos</p>
              <p className="wb-empty__text">Este mensaje no incluye archivos adjuntos.</p>
            </div>
          ) : (
            <ul className="wb-attachment-list">
              {attachments.map((attachment) => (
                <AttachmentRow
                  key={attachment.PartID}
                  attachment={attachment}
                  messageId={messageId}
                />
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  )
}
