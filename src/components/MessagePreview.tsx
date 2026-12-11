import { lazy, Suspense, useState } from 'react'
import {
  ImageOff,
  MailOpen,
  Monitor,
  RefreshCw,
  Smartphone,
  Tablet,
} from 'lucide-react'
import { AttachmentsPanel } from '@/components/AttachmentsPanel'
import { ErrorState } from '@/components/ErrorState'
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
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { HeadersPanel } from '@/components/HeadersPanel'
import { MessageHeader } from '@/components/MessageHeader'
import { mailpitMessageUrl, previewUrl, rawUrl } from '@/api/urls'
import type {
  MailpitHeaders,
  MailpitMessageDetail,
  MailpitMessageSummary,
} from '@/api/types'

const ChecksTab = lazy(async () => {
  const module = await import('@/features/mailbox/components/ChecksTab')
  return { default: module.ChecksTab }
})

const SourcePanel = lazy(async () => {
  const module = await import('@/components/SourcePanel')
  return { default: module.SourcePanel }
})

export type DetailTab = 'preview' | 'headers' | 'checks' | 'attachments'
export type SourceMode = 'rendered' | 'html' | 'text' | 'raw'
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
  sourceCode: string | null
  sourceLoading: boolean
  sourceError: string | null
  onTabChange: (tab: DetailTab) => void
  onSourceChange: (source: SourceMode) => void
  onDeviceChange: (device: Device) => void
  onToggleRead: () => void
  onRequestDelete: () => void
  onOpenInspector: () => void
  inspectorOpen: boolean
  onBack?: () => void
  relayEnabled?: boolean
  onRelease?: (id: string) => void
  onBackToMailbox?: () => void
  onRefresh: () => void
  onRetry: () => void
  onRetrySource: () => void
}

function SourceSkeleton() {
  return (
    <div className="space-y-2 p-4" role="status" aria-label="Cargando fuente">
      <Skeleton className="h-3 w-1/2" />
      <Skeleton className="h-3 w-2/3" />
      <Skeleton className="h-40 w-full" />
    </div>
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
  sourceCode,
  sourceLoading,
  sourceError,
  onTabChange,
  onSourceChange,
  onDeviceChange,
  onToggleRead,
  onRequestDelete,
  onOpenInspector,
  inspectorOpen,
  onBack,
  relayEnabled = false,
  onRelease,
  onBackToMailbox,
  onRefresh,
  onRetry,
  onRetrySource,
}: MessagePreviewProps) {
  const messageId = detail?.ID ?? summary?.ID ?? null
  const subject = detail?.Subject ?? summary?.Subject ?? '(sin asunto)'
  const attachments = detail?.Attachments ?? []
  const resetKey = `${messageId ?? 'none'}:${previewKey}`
  const [allowedImages, setAllowedImages] = useState<{
    key: string
    value: boolean
  } | null>(null)
  const allowRemote = Boolean(messageId) && allowedImages?.key === resetKey && allowedImages.value

  if (error) {
    return (
      <section
        className="wb-panel wb-preview flex h-full min-h-0 flex-col"
        aria-label="Vista previa del mensaje"
      >
        <ErrorState
          className="flex-1"
          title="No se pudo abrir el mensaje"
          message={error}
          onRetry={onRetry}
          onBack={onBackToMailbox}
        />
      </section>
    )
  }

  if (!messageId) {
    return (
      <section className="wb-panel wb-preview flex h-full min-h-0 flex-col" aria-label="Vista previa del mensaje">
        {loading ? (
          <div className="space-y-3 p-6">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-48 w-full" />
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

  const isRaw = source === 'raw'
  const sourcePanel =
    source === 'html' ? (
      <Suspense fallback={<SourceSkeleton />}>
        <SourcePanel
          code={detail?.HTML ?? ''}
          language="xml"
          label="HTML fuente"
          downloadHref={rawUrl(messageId)}
          downloadLabel="Descargar .eml"
        />
      </Suspense>
    ) : source === 'text' || source === 'raw' ? (
      sourceError && sourceCode === null ? (
        <ErrorState
          className="flex-1"
          title="No se pudo cargar la fuente"
          message={sourceError}
          onRetry={onRetrySource}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          {sourceError ? (
            <div
              role="alert"
              className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-1.5 text-xs"
            >
              <span className="truncate" title={sourceError}>
                {sourceError}
              </span>
              <Button variant="ghost" size="xs" onClick={onRetrySource}>
                Reintentar
              </Button>
            </div>
          ) : null}
          {sourceLoading && sourceCode === null ? (
            <SourceSkeleton />
          ) : (
            <Suspense fallback={<SourceSkeleton />}>
              <SourcePanel
                code={sourceCode ?? ''}
                language="plaintext"
                label={isRaw ? 'Raw' : 'Texto'}
                downloadHref={isRaw ? rawUrl(messageId) : undefined}
                downloadLabel={isRaw ? 'Descargar .eml' : undefined}
              />
            </Suspense>
          )}
        </div>
      )
    ) : null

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
        relayEnabled={relayEnabled}
        onRelease={onRelease}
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
            <TabsTrigger value="checks">Checks</TabsTrigger>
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
                  <SelectItem value="raw">Raw</SelectItem>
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

        {tab === 'preview' && source === 'rendered' ? (
          <div
            role="status"
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-1.5"
          >
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ImageOff className="size-3.5" />
              {allowRemote ? 'Imágenes remotas cargadas' : 'Imágenes remotas bloqueadas'}
            </span>
            <span className="flex items-center gap-1">
              {allowRemote ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => setAllowedImages({ key: resetKey, value: false })}
                >
                  Volver a bloquear
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setAllowedImages({ key: resetKey, value: true })}
                >
                  Cargar imágenes
                </Button>
              )}
              <Button asChild variant="ghost" size="xs">
                <a
                  href={mailpitMessageUrl(messageId)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir en Mailpit
                </a>
              </Button>
            </span>
          </div>
        ) : null}

        <TabsContent
          value="preview"
          className="mt-0 flex min-h-0 flex-1 flex-col data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
        >
          {source === 'rendered' ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <p className="shrink-0 px-3 py-1.5 font-mono text-[10px] tracking-[0.04em] text-muted-foreground">
                Preview en sandbox ·{' '}
                {allowRemote ? 'imágenes remotas permitidas' : 'recursos remotos bloqueados'}
              </p>
              <div className="wb-mail-shell min-h-0 flex-1" data-device={device}>
                <iframe
                  key={`${messageId}-${previewKey}-${allowRemote ? 'remote' : 'blocked'}`}
                  className="wb-mail-frame animate-in fade-in-0 duration-[var(--wb-motion-overlay)]"
                  title={`Vista previa del correo ${subject}`}
                  src={previewUrl(messageId, allowRemote)}
                  sandbox="allow-popups"
                />
              </div>
            </div>
          ) : (
            sourcePanel
          )}
        </TabsContent>

        <TabsContent
          value="headers"
          className="mt-0 min-h-0 flex-1 overflow-hidden data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
        >
          <HeadersPanel headers={headers} />
        </TabsContent>

        <TabsContent
          value="checks"
          className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
        >
          <Suspense
            fallback={
              <div
                role="status"
                className="p-4 font-mono text-[10px] tracking-[0.12em] uppercase text-muted-foreground"
              >
                Cargando checks…
              </div>
            }
          >
            <ChecksTab
              messageId={messageId}
              detail={detail}
              loading={loading}
            />
          </Suspense>
        </TabsContent>

        <TabsContent
          value="attachments"
          className="mt-0 min-h-0 flex-1 overflow-hidden data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
        >
          <AttachmentsPanel messageId={messageId} attachments={attachments} />
        </TabsContent>
      </Tabs>
    </section>
  )
}
