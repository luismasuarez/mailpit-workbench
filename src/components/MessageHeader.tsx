import {
  ArrowLeft,
  Download,
  ExternalLink,
  Mail,
  MailOpen,
  MoreHorizontal,
  PanelRight,
  Send,
  Trash2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/StatusBadge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { usePreferences } from '@/app/preferences-context'
import { useI18n } from '@/app/i18n-context'
import { addressName, formatFullDate, formatSize } from '@/lib/format'
import { mailpitMessageUrl, rawUrl } from '@/api/urls'
import type { MailpitMessageDetail, MailpitMessageSummary } from '@/api/types'
import { projectTag, tagColor, tagLabel } from '@/lib/tags'
import { RELAY_DISABLED_REASON_KEY } from '@/lib/releaseCopy'

export interface MessageHeaderProps {
  summary: MailpitMessageSummary | null
  detail: MailpitMessageDetail | null
  read: boolean
  onToggleRead: () => void
  onRequestDelete: () => void
  onOpenInspector: () => void
  inspectorOpen: boolean
  onBack?: () => void
  relayEnabled?: boolean
  onRelease?: (id: string) => void
}

export function MessageHeader({
  summary,
  detail,
  read,
  onToggleRead,
  onRequestDelete,
  onOpenInspector,
  inspectorOpen,
  onBack,
  relayEnabled = false,
  onRelease,
}: MessageHeaderProps) {
  const { preferences } = usePreferences()
  const { locale, t } = useI18n()
  const messageId = detail?.ID ?? summary?.ID
  if (!messageId) return null

  const subject = detail?.Subject ?? summary?.Subject ?? t('message.noSubject')
  const relayDisabledReason = t(RELAY_DISABLED_REASON_KEY)
  const from = detail?.From ?? summary?.From
  const date = detail?.Date ?? summary?.Created
  const size = detail?.Size ?? summary?.Size ?? 0
  const tags = detail?.Tags ?? summary?.Tags ?? []
  const tag = projectTag(tags)
  const otherTags = tags.filter((item) => item !== tag)
  const unsubscribeError = detail?.ListUnsubscribe.Errors.trim() ?? ''

  return (
    <header className="flex shrink-0 items-start gap-2 border-b border-border px-3 py-2.5">
      {onBack ? (
        <Button
          variant="ghost"
          size="icon-sm"
          className="mt-0.5 shrink-0"
          aria-label={t('message.back')}
          title={t('message.back')}
          onClick={onBack}
        >
          <ArrowLeft />
        </Button>
      ) : null}

      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[15px] leading-tight font-semibold" title={subject}>
          {subject}
        </h2>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {addressName(from)} · {formatFullDate(date, locale, preferences.timeZone)} ·{' '}
          {formatSize(size)}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {tag ? (
            <Badge variant="outline" className="gap-1 font-mono text-[10px] font-normal">
              <span
                className="size-1.5 rounded-full"
                style={{ backgroundColor: tagColor(tag) }}
              />
              {tagLabel(tag)}
            </Badge>
          ) : (
            <Badge variant="outline" className="font-mono text-[10px] font-normal text-muted-foreground">
              {t('mailbox.row.noProject')}
            </Badge>
          )}
          {otherTags.map((item) => (
            <Badge
              key={item}
              variant="secondary"
              className="font-mono text-[10px] font-normal"
            >
              {item}
            </Badge>
          ))}
          {unsubscribeError ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  tabIndex={0}
                  aria-label={t('message.subscriptionError', {
                    error: unsubscribeError,
                  })}
                  className="inline-flex rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <StatusBadge tone="warning" icon="warning">
                    {t('message.subscription')}
                  </StatusBadge>
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-xs">
                {unsubscribeError}
              </TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        {read ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-disabled={true}
                aria-label={t('message.read.unavailableLabel')}
                title={t('message.read.unavailableTitle')}
                className="cursor-not-allowed opacity-50"
                onClick={(event) => event.preventDefault()}
              >
                <Mail />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {t('message.read.unavailableTooltip')}
            </TooltipContent>
          </Tooltip>
        ) : (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('message.read.markAsRead')}
            title={t('message.read.markAsRead')}
            onClick={onToggleRead}
          >
            <MailOpen />
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('message.action.moreLabel')}
              title={t('message.action.moreTitle')}
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem asChild>
              <a href={rawUrl(messageId)} download>
                <Download />
                {t('message.action.downloadEml')}
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={mailpitMessageUrl(messageId)} target="_blank" rel="noreferrer">
                <ExternalLink />
                {t('message.action.openInMailpit')}
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <div
              role="none"
              title={relayEnabled ? undefined : relayDisabledReason}
            >
              <DropdownMenuItem
                disabled={!relayEnabled}
                title={relayEnabled ? undefined : relayDisabledReason}
                onSelect={() => onRelease?.(messageId)}
              >
                <Send />
                {t('message.action.release')}
              </DropdownMenuItem>
            </div>
            <DropdownMenuItem
              aria-pressed={inspectorOpen}
              onSelect={onOpenInspector}
            >
              <PanelRight />
              {t('message.action.inspector')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('message.action.delete')}
          title={t('message.action.delete')}
          onClick={onRequestDelete}
        >
          <Trash2 />
        </Button>
      </div>
    </header>
  )
}
