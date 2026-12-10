import { File, MailOpen, MailWarning, Monitor, Paperclip, RefreshCw, Smartphone, Tablet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { HeadersPanel } from '@/components/HeadersPanel'
import { MessageHeader } from '@/components/MessageHeader'
import { SourcePanel } from '@/components/SourcePanel'
import { attachmentUrl, previewUrl, rawUrl } from '@/lib/mailpit'
import type {
  MailpitAttachment,
  MailpitHeaders,
  MailpitMessageDetail,
  MailpitMessageSummary,
} from '@/lib/mailpit'
import { formatSize } from '@/lib/format'

export type DetailTab = 'preview' | 'headers' | 'attachments'
export type SourceMode = 'rendered' | 'html' | 'text'
export type Device = 'desktop' | 'tablet' | 'mobile'

export interface MessagePreviewProps {
  summary: MailpitMessageSummary | null
  detail: MailpitMessageDetail | null
  headers: MailpitHeaders | null
  loading: boolean
  error: string | null
  previewKey: number
  read: boolean
  tab: DetailTab
  source: SourceMode
  device: Device
  onTabChange: (tab: DetailTab) => void
  onSourceChange: (source: SourceMode) => void
  onDeviceChange: (device: Device) => void
  onToggleRead: () => void
  onRequestDelete: () => void
  onOpenInspector: () => void
  inspectorOpen: boolean
  onBack?: () => void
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
    <li className="flex items-center gap-2 border-b border-border px-3 py-2 last:border-0">
      <File className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{attachment.FileName || 'Adjunto'}</span>
        <span className="block font-mono text-[11px] text-muted-foreground">
          {attachment.ContentType} · {formatSize(attachment.Size)}
        </span>
      </span>
      <Button asChild variant="outline" size="xs">
        <a href={attachmentUrl(messageId, attachment.PartID)} download>
          Descargar
        </a>
      </Button>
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
  read,
  tab,
  source,
  device,
  onTabChange,
  onSourceChange,
  onDeviceChange,
  onToggleRead,
  onRequestDelete,
  onOpenInspector,
  inspectorOpen,
  onBack,
  onRefresh,
  onRetry,
}: MessagePreviewProps) {
  const messageId = detail?.ID ?? summary?.ID ?? null
  const subject = detail?.Subject ?? summary?.Subject ?? '(sin asunto)'
  const attachments = detail?.Attachments ?? []

  if (!messageId) {
    return (
      <section className="wb-panel wb-preview flex h-full min-h-0 flex-col" aria-label="Vista previa del mensaje">
        {error ? (
          <div className="flex flex-1 items-center justify-center p-4">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MailWarning />
                </EmptyMedia>
                <EmptyTitle>No se pudo abrir el mensaje</EmptyTitle>
                <EmptyDescription>{error}</EmptyDescription>
              </EmptyHeader>
              <Button variant="outline" size="sm" onClick={onRetry}>
                Reintentar
              </Button>
            </Empty>
          </div>
        ) : loading ? (
          <div className="space-y-3 p-6">
            <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-48 animate-pulse rounded bg-muted" />
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center p-4">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <MailOpen />
                </EmptyMedia>
                <EmptyTitle>Selecciona un mensaje</EmptyTitle>
                <EmptyDescription>
                  Elige un correo de la lista para ver su contenido, headers y adjuntos.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        )}
      </section>
    )
  }

  return (
    <section
      className="wb-panel wb-preview flex h-full min-h-0 flex-col"
      aria-label={`Vista previa del mensaje: ${subject}`}
    >
      <MessageHeader
        summary={summary}
        detail={detail}
        read={read}
        onToggleRead={onToggleRead}
        onRequestDelete={onRequestDelete}
        onOpenInspector={onOpenInspector}
        inspectorOpen={inspectorOpen}
        onBack={onBack}
      />

      <Tabs
        value={tab}
        onValueChange={(value) => onTabChange(value as DetailTab)}
        className="flex min-h-0 flex-1 flex-col gap-0"
      >
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-1.5">
          <TabsList variant="line" className="h-8">
            <TabsTrigger value="preview">Vista previa</TabsTrigger>
            <TabsTrigger value="headers">Headers</TabsTrigger>
            <TabsTrigger value="attachments">
              Adjuntos
              {attachments.length > 0 ? (
                <span className="font-mono text-[10px] tabular-nums">{attachments.length}</span>
              ) : null}
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-1.5">
            {tab === 'preview' ? (
              <Select value={source} onValueChange={(value) => onSourceChange(value as SourceMode)}>
                <SelectTrigger size="sm" className="h-7 w-[150px] text-xs" aria-label="Fuente del mensaje">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="rendered">Renderizado</SelectItem>
                  <SelectItem value="html">HTML fuente</SelectItem>
                  <SelectItem value="text">Texto</SelectItem>
                </SelectContent>
              </Select>
            ) : null}

            {tab === 'preview' && source === 'rendered' ? (
              <ToggleGroup
                type="single"
                size="sm"
                value={device}
                onValueChange={(value) => {
                  if (value) onDeviceChange(value as Device)
                }}
                aria-label="Ancho de la vista previa"
              >
                <ToggleGroupItem value="mobile" aria-label="Vista móvil" title="Vista móvil">
                  <Smartphone />
                </ToggleGroupItem>
                <ToggleGroupItem value="tablet" aria-label="Vista tablet" title="Vista tablet">
                  <Tablet />
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="desktop"
                  aria-label="Vista escritorio"
                  title="Vista escritorio"
                >
                  <Monitor />
                </ToggleGroupItem>
              </ToggleGroup>
            ) : null}

            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Actualizar vista previa"
              title="Actualizar vista previa"
              onClick={onRefresh}
            >
              <RefreshCw className={loading ? 'animate-spin' : undefined} />
            </Button>
          </div>
        </div>

        <TabsContent
          value="preview"
          className="mt-0 flex min-h-0 flex-1 flex-col data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
        >
          {source === 'rendered' ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <p className="shrink-0 px-3 py-1.5 font-mono text-[10px] tracking-[0.04em] text-muted-foreground">
                Preview en sandbox · recursos remotos bloqueados
              </p>
              <div className="wb-mail-shell min-h-0 flex-1" data-device={device}>
                <iframe
                  key={`${messageId}-${previewKey}`}
                  className="wb-mail-frame animate-in fade-in-0 duration-[var(--wb-motion-overlay)]"
                  title={`Vista previa del correo ${subject}`}
                  src={previewUrl(messageId)}
                  sandbox="allow-popups"
                />
              </div>
            </div>
          ) : source === 'html' ? (
            <SourcePanel
              code={detail?.HTML ?? ''}
              language="xml"
              label="HTML fuente"
              downloadHref={rawUrl(messageId)}
              downloadLabel="Descargar .eml"
            />
          ) : (
            <SourcePanel code={detail?.Text ?? ''} language="plaintext" label="Texto" />
          )}
        </TabsContent>

        <TabsContent
          value="headers"
          className="mt-0 min-h-0 flex-1 overflow-hidden data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
        >
          <HeadersPanel headers={headers} />
        </TabsContent>

        <TabsContent
          value="attachments"
          className="mt-0 min-h-0 flex-1 overflow-hidden data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
        >
          {attachments.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-4">
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Paperclip />
                  </EmptyMedia>
                  <EmptyTitle>Sin adjuntos</EmptyTitle>
                  <EmptyDescription>Este mensaje no incluye archivos adjuntos.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          ) : (
            <ul className="max-h-full overflow-y-auto">
              {attachments.map((attachment) => (
                <AttachmentRow
                  key={attachment.PartID}
                  attachment={attachment}
                  messageId={messageId}
                />
              ))}
            </ul>
          )}
        </TabsContent>
      </Tabs>
    </section>
  )
}
