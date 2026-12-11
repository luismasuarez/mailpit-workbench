import { AlertTriangle, ChevronLeft, ChevronRight, Inbox, Paperclip, Search } from 'lucide-react'
import { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/ErrorState'
import { usePreferences } from '@/app/preferences-context'
import { PAGE_SIZES } from '../hooks/useMailboxParams'
import type { MailpitMessageSummary } from '@/api/types'
import { addressName, formatListDate, formatSize, pluralize } from '@/lib/format'
import { projectTag, tagColor, tagLabel, UNASSIGNED } from '@/lib/tags'

export interface InboxListProps {
  messages: MailpitMessageSummary[]
  total: number
  selectedId: string | null
  loading: boolean
  error: string | null
  activeTag: string | null
  smtpAddress: string
  pageSize: number
  rangeStart: number
  rangeEnd: number
  canPrev: boolean
  canNext: boolean
  hasQuery: boolean
  windowGuard: { shown: number; total: number } | null
  onSelect: (id: string) => void
  onPrev: () => void
  onNext: () => void
  onPageSize: (size: number) => void
  onRetry: () => void
  onClearSearch: () => void
}

function SkeletonRows() {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: 7 }, (_, index) => (
        <div className="space-y-2" key={index}>
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-3 w-16" />
          </div>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  )
}

export function InboxList({
  messages,
  total,
  selectedId,
  loading,
  error,
  activeTag,
  smtpAddress,
  pageSize,
  rangeStart,
  rangeEnd,
  canPrev,
  canNext,
  hasQuery,
  windowGuard,
  onSelect,
  onPrev,
  onNext,
  onPageSize,
  onRetry,
  onClearSearch,
}: InboxListProps) {
  const { preferences } = usePreferences()
  const showEmpty = !loading && messages.length === 0 && !error
  const showError = !loading && messages.length === 0 && error

  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set())
  const [knownMessages, setKnownMessages] = useState(messages)
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(
    () => new Set(messages.map((message) => message.ID)),
  )

  if (messages !== knownMessages) {
    const nextNewIds = new Set(
      messages.filter((message) => !seen.has(message.ID)).map((message) => message.ID),
    )
    const nextSeen = new Set(seen)
    for (const message of messages) nextSeen.add(message.ID)

    setKnownMessages(messages)
    setSeen(nextSeen)
    setNewIds(nextNewIds)
  }

  const bulk = newIds.size > 3 || newIds.size >= messages.length

  const emptyTitle = hasQuery
    ? 'Sin resultados'
    : activeTag === UNASSIGNED
      ? 'No hay mensajes sin proyecto'
      : activeTag
        ? `Sin correos en ${tagLabel(activeTag)}`
        : 'Bandeja vacía'

  const emptyDescription = hasQuery ? (
    'Ajusta la búsqueda o límpiala para ver el resto de la bandeja.'
  ) : activeTag === UNASSIGNED ? (
    'Los correos sin tag de proyecto, o con un tag desconocido, aparecen aquí.'
  ) : activeTag ? (
    <>
      Envía un correo a <span className="font-mono">{smtpAddress}</span> con{' '}
      <span className="font-mono">X-Tags: {activeTag}</span> y aparecerá aquí.
    </>
  ) : (
    <>
      Envía un correo a <span className="font-mono">{smtpAddress}</span>. Si quieres separarlo por
      proyecto, añade <span className="font-mono">X-Tags: wb.project.&lt;slug&gt;</span>.
    </>
  )

  return (
    <section className="wb-panel wb-message-list flex h-full min-h-0 flex-col" aria-label="Lista de mensajes">
      <header className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
            Mensajes
          </span>
          <span className="font-mono text-xs tabular-nums">{total}</span>
        </div>
      </header>

      {windowGuard ? (
        <p className="shrink-0 border-b border-border px-3 py-1.5 text-[10px] text-muted-foreground">
          Viendo los {windowGuard.shown} más recientes de {windowGuard.total} mensajes
        </p>
      ) : null}

      {error && messages.length > 0 ? (
        <Alert className="m-2 shrink-0 py-2">
          <AlertTriangle className="size-3.5" />
          <AlertDescription className="flex items-center gap-2 text-xs">
            No se pudo actualizar. Mostrando la última lista.
            <Button variant="link" size="xs" onClick={onRetry}>
              Reintentar
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <ScrollArea className="min-h-0 flex-1">
        <div role="listbox" aria-label="Mensajes" aria-busy={loading}>
          {loading && messages.length === 0 ? <SkeletonRows /> : null}

          {showEmpty ? (
            <div className="flex min-h-[280px] items-center justify-center p-4">
              <Empty className="border-0">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    {hasQuery ? <Search /> : <Inbox />}
                  </EmptyMedia>
                  <EmptyTitle>{emptyTitle}</EmptyTitle>
                  <EmptyDescription>{emptyDescription}</EmptyDescription>
                </EmptyHeader>
                {hasQuery ? (
                  <EmptyContent>
                    <Button variant="outline" size="sm" onClick={onClearSearch}>
                      Limpiar búsqueda
                    </Button>
                  </EmptyContent>
                ) : null}
              </Empty>
            </div>
          ) : null}

          {showError ? (
            <ErrorState
              className="min-h-[280px]"
              title="No se pudo cargar la bandeja"
              message={error}
              onRetry={onRetry}
            />
          ) : null}

          {messages.map((message, index) => {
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
                data-enter={index < 10 ? 'true' : undefined}
                data-fresh={!bulk && newIds.has(message.ID) ? 'true' : undefined}
                style={index < 10 ? { animationDelay: `${Math.min(index, 8) * 16}ms` } : undefined}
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
                      <Paperclip
                        className="size-3"
                        aria-label={`${message.Attachments} ${pluralize(message.Attachments, 'adjunto', 'adjuntos')}`}
                      />
                    ) : null}
                    <span>{formatSize(message.Size)}</span>
                    <span>{formatListDate(message.Created, preferences.timeZone)}</span>
                  </span>
                </span>

                <span className="wb-message-row__subject">{subject}</span>

                <span className="wb-message-row__bottom">
                  <span className="wb-message-row__snippet">
                    {message.Snippet || 'Sin vista previa.'}
                  </span>
                  {tag ? (
                    <Badge
                      variant="outline"
                      className="shrink-0 gap-1 px-1.5 py-0 font-mono text-[10px] font-normal"
                    >
                      <span
                        className="size-1.5 rounded-full"
                        style={{ backgroundColor: tagColor(tag) }}
                      />
                      {tagLabel(tag)}
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="shrink-0 gap-1 px-1.5 py-0 text-[10px] font-normal text-muted-foreground"
                    >
                      <AlertTriangle className="size-2.5" />
                      Sin proyecto
                    </Badge>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </ScrollArea>

      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-t border-border px-3 py-2">
        <span className="whitespace-nowrap font-mono text-xs tabular-nums text-muted-foreground">
          {rangeStart}–{rangeEnd} de {total}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Select value={String(pageSize)} onValueChange={(value) => onPageSize(Number(value))}>
            <SelectTrigger size="sm" className="h-7 w-[118px] text-xs" aria-label="Mensajes por página">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size} por página
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Página anterior"
            disabled={!canPrev}
            onClick={onPrev}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Página siguiente"
            disabled={!canNext}
            onClick={onNext}
          >
            <ChevronRight />
          </Button>
        </div>
      </footer>
    </section>
  )
}
