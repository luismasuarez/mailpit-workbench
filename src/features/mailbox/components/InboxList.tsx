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
import { useI18n } from '@/app/i18n-context'
import { usePreferences } from '@/app/preferences-context'
import { PAGE_SIZES } from '../hooks/useMailboxParams'
import type { MailpitMessageSummary } from '@/api/types'
import { addressName, formatListDate, formatSize } from '@/lib/format'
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
  const { locale, plural, t } = useI18n()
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
    ? t('mailbox.empty.searchTitle')
    : activeTag === UNASSIGNED
      ? t('mailbox.empty.unassignedTitle')
      : activeTag
        ? t('mailbox.empty.tagTitle', { tag: tagLabel(activeTag) })
        : t('mailbox.empty.inboxTitle')

  const emptyDescription = hasQuery ? (
    t('mailbox.empty.searchDescription')
  ) : activeTag === UNASSIGNED ? (
    t('mailbox.empty.unassignedDescription')
  ) : activeTag ? (
    <>
      {t('mailbox.empty.tagBefore')}{' '}
      <span className="font-mono">{smtpAddress}</span>{' '}
      {t('mailbox.empty.tagMiddle')}{' '}
      <span className="font-mono">X-Tags: {activeTag}</span>{' '}
      {t('mailbox.empty.tagAfter')}
    </>
  ) : (
    <>
      {t('mailbox.empty.inboxBefore')}{' '}
      <span className="font-mono">{smtpAddress}</span>
      {t('mailbox.empty.inboxMiddle')}{' '}
      <span className="font-mono">X-Tags: wb.project.&lt;slug&gt;</span>
      {t('mailbox.empty.inboxAfter')}
    </>
  )

  return (
    <section
      className="wb-panel wb-message-list flex h-full min-h-0 flex-col"
      aria-label={t('mailbox.list.label')}
    >
      <header className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
            {t('mailbox.list.heading')}
          </span>
          <span className="font-mono text-xs tabular-nums">{total}</span>
        </div>
      </header>

      {windowGuard ? (
        <p className="shrink-0 border-b border-border px-3 py-1.5 text-[10px] text-muted-foreground">
          {t('mailbox.list.windowGuard', {
            shown: windowGuard.shown,
            total: windowGuard.total,
          })}
        </p>
      ) : null}

      {error && messages.length > 0 ? (
        <Alert className="m-2 shrink-0 py-2">
          <AlertTriangle className="size-3.5" />
          <AlertDescription className="flex items-center gap-2 text-xs">
            {t('mailbox.list.stale')}
            <Button variant="link" size="xs" onClick={onRetry}>
              {t('common.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <ScrollArea className="min-h-0 flex-1">
        <div role="listbox" aria-label={t('mailbox.list.heading')} aria-busy={loading}>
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
                      {t('mailbox.search.clear')}
                    </Button>
                  </EmptyContent>
                ) : null}
              </Empty>
            </div>
          ) : null}

          {showError ? (
            <ErrorState
              className="min-h-[280px]"
              title={t('mailbox.list.errorTitle')}
              message={error}
              onRetry={onRetry}
            />
          ) : null}

          {messages.map((message, index) => {
            const subject = message.Subject || t('mailbox.row.noSubject')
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
                        <span className="visually-hidden">{t('mailbox.row.unread')}</span>
                      </>
                    )}
                    <span className="wb-message-row__name">{addressName(message.From)}</span>
                  </span>
                  <span className="wb-message-row__meta">
                    {message.Attachments > 0 ? (
                      <Paperclip
                        className="size-3"
                        aria-label={plural('mailbox.attachments', message.Attachments)}
                      />
                    ) : null}
                    <span>{formatSize(message.Size)}</span>
                    <span>
                      {formatListDate(message.Created, locale, preferences.timeZone)}
                    </span>
                  </span>
                </span>

                <span className="wb-message-row__subject">{subject}</span>

                <span className="wb-message-row__bottom">
                  <span className="wb-message-row__snippet">
                    {message.Snippet || t('mailbox.row.noSnippet')}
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
                      {t('mailbox.row.noProject')}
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
          {t('mailbox.footer.range', {
            start: rangeStart,
            end: rangeEnd,
            total,
          })}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <Select value={String(pageSize)} onValueChange={(value) => onPageSize(Number(value))}>
            <SelectTrigger
              size="sm"
              className="h-7 w-[118px] text-xs"
              aria-label={t('mailbox.footer.pageSizeLabel')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {t('mailbox.footer.perPage', { size })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('mailbox.footer.previous')}
            disabled={!canPrev}
            onClick={onPrev}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('mailbox.footer.next')}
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
