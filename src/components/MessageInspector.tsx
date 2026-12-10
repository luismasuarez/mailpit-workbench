import type {
  MailpitAttachment,
  MailpitMessageDetail,
  MailpitMessageSummary,
} from '../lib/mailpit'
import { attachmentUrl, rawUrl } from '../lib/mailpit'
import {
  addressLine,
  addressName,
  formatFullDate,
  formatSize,
  pluralize,
  projectTag,
} from '../lib/format'
import { Icon } from './ds/Icon'

export interface MessageInspectorProps {
  summary: MailpitMessageSummary | null
  detail: MailpitMessageDetail | null
  read: boolean
  open: boolean
  onClose: () => void
  onToggleRead: () => void
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

function AttachmentItem({
  attachment,
  messageId,
}: {
  attachment: MailpitAttachment
  messageId: string
}) {
  return (
    <div className="wb-inspector-attachment">
      <Icon name="paperclip" size={14} />
      <span className="wb-mono wb-inspector-attachment__name">
        {attachment.FileName || 'Adjunto'} · {formatSize(attachment.Size)}
      </span>
      <a
        className="wb-btn wb-btn--small"
        href={attachmentUrl(messageId, attachment.PartID)}
        download
      >
        Descargar
      </a>
    </div>
  )
}

export function MessageInspector({
  summary,
  detail,
  read,
  open,
  onClose,
  onToggleRead,
}: MessageInspectorProps) {
  const messageId = detail?.ID ?? summary?.ID
  if (!messageId) return null

  const from = detail?.From ?? summary?.From
  const to = detail?.To ?? summary?.To ?? []
  const cc = detail?.Cc ?? summary?.Cc ?? []
  const date = detail?.Date ?? summary?.Created
  const tags = detail?.Tags ?? summary?.Tags ?? []
  const size = detail?.Size ?? summary?.Size ?? 0
  const messageID = detail?.MessageID ?? summary?.MessageID ?? ''
  const attachments = detail?.Attachments ?? []
  const inline = detail?.Inline ?? []
  const tag = projectTag(tags)
  const senderName = addressName(from)

  return (
    <aside
      id="message-inspector"
      className="wb-panel wb-inspector"
      data-open={open ? 'true' : 'false'}
      aria-label="Inspector de mensaje"
    >
      <header className="wb-panel__header">
        <span className="wb-table-label">Inspector</span>
        <span className="wb-inspector__id wb-mono" title={messageId}>
          {messageId.slice(0, 12)}
        </span>
        <button
          type="button"
          className="wb-icon-btn wb-inspector__close"
          aria-label="Cerrar inspector"
          onClick={onClose}
        >
          <Icon name="x" size={14} />
        </button>
      </header>

      <div className="wb-inspector__body">
        <div className="wb-inspector__sender">
          <span className="wb-inspector__avatar wb-mono" aria-hidden="true">
            {initials(senderName)}
          </span>
          <span className="wb-inspector__sender-text">
            <span className="wb-inspector__sender-name" title={senderName}>
              {senderName}
            </span>
            <span className="wb-mono wb-inspector__sender-address" title={from?.Address}>
              {from?.Address ?? '—'}
            </span>
          </span>
        </div>

        <dl className="wb-inspector__facts">
          <dt>Para</dt>
          <dd className="wb-mono" title={addressLine(to)}>
            {addressLine(to)}
          </dd>
          {cc.length > 0 ? (
            <>
              <dt>Cc</dt>
              <dd className="wb-mono" title={addressLine(cc)}>
                {addressLine(cc)}
              </dd>
            </>
          ) : null}
          <dt>Fecha</dt>
          <dd className="wb-mono" title={formatFullDate(date)}>
            {formatFullDate(date)}
          </dd>
        </dl>

        <div className="wb-inspector__divider" />

        <section className="wb-inspector__section">
          <p className="wb-label-mono">Tags</p>
          <div className="wb-inspector__tags">
            {tag ? (
              <span className="wb-tag wb-tag--managed" aria-label={`Etiqueta de proyecto: ${tag}`}>
                <span className="wb-project-dot" aria-hidden="true" />
                {tag}
              </span>
            ) : (
              <span className="wb-unassigned">
                <Icon name="alert-triangle" size={12} aria-hidden="true" />
                Sin proyecto
              </span>
            )}
            {tags
              .filter((item) => item !== tag)
              .map((item) => (
                <span className="wb-tag" key={item}>
                  {item}
                </span>
              ))}
          </div>
        </section>

        <div className="wb-inspector__divider" />

        <section className="wb-inspector__section">
          <p className="wb-label-mono">Checks</p>
          <div className="wb-check-row">
            <span>HTML</span>
            <span className="wb-mono">S6</span>
          </div>
          <div className="wb-check-row">
            <span>Links</span>
            <span className="wb-mono">S6</span>
          </div>
          <div className="wb-check-row">
            <span className="wb-muted">Spam: No disponible</span>
            <a href="#/settings">Configurar</a>
          </div>
        </section>

        <div className="wb-inspector__divider" />

        <section className="wb-inspector__section">
          <p className="wb-label-mono">Adjuntos</p>
          {attachments.length === 0 ? (
            <p className="wb-muted wb-inspector__muted">Sin archivos adjuntos.</p>
          ) : (
            <div className="wb-inspector__attachments">
              {attachments.map((attachment) => (
                <AttachmentItem
                  key={attachment.PartID}
                  attachment={attachment}
                  messageId={messageId}
                />
              ))}
            </div>
          )}
          {inline.length > 0 ? (
            <p className="wb-mono wb-inspector__muted">
              {inline.length} {pluralize(inline.length, 'imagen inline', 'imágenes inline')}
            </p>
          ) : null}
        </section>

        <div className="wb-inspector__divider" />

        <section className="wb-inspector__section">
          <p className="wb-label-mono">Acciones</p>
          <button type="button" className="wb-action-button" onClick={onToggleRead}>
            <Icon name={read ? 'mail-open' : 'mail'} size={14} />
            {read ? 'Marcar como no leído' : 'Marcar como leído'}
          </button>
          <a className="wb-action-button" href={rawUrl(messageId)} download>
            <Icon name="download" size={14} />
            Descargar .eml
          </a>
          <button
            type="button"
            className="wb-action-button"
            disabled
            title="Relay deshabilitado. Configura MP_SMTP_RELAY_* para habilitar release."
          >
            <span className="wb-action-button__label">
              <Icon name="send" size={14} />
              Release
            </span>
            <span className="wb-mono wb-action-button__hint">Relay deshabilitado</span>
          </button>
        </section>

        <div className="wb-inspector__divider" />

        <section className="wb-inspector__section">
          <p className="wb-label-mono">Metadatos</p>
          <dl className="wb-inspector__facts">
            <dt>Message-ID</dt>
            <dd className="wb-mono wb-inspector__truncate" title={messageID}>
              {messageID || '—'}
            </dd>
            <dt>Tamaño</dt>
            <dd className="wb-mono">{formatSize(size)}</dd>
          </dl>
        </section>
      </div>
    </aside>
  )
}
