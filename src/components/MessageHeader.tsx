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
import { addressName, formatFullDate, formatSize } from '@/lib/format'
import { mailpitMessageUrl, rawUrl } from '@/api/urls'
import type { MailpitMessageDetail, MailpitMessageSummary } from '@/api/types'
import { projectTag, tagColor, tagLabel } from '@/lib/tags'
import { RELAY_DISABLED_REASON } from '@/lib/releaseCopy'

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
  const messageId = detail?.ID ?? summary?.ID
  if (!messageId) return null

  const subject = detail?.Subject ?? summary?.Subject ?? '(sin asunto)'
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
          aria-label="Volver a la bandeja"
          title="Volver a la bandeja"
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
          {addressName(from)} · {formatFullDate(date, preferences.timeZone)} · {formatSize(size)}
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
              Sin proyecto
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
                  aria-label={`Suscripción con errores: ${unsubscribeError}`}
                  className="inline-flex rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <StatusBadge tone="warning" icon="warning">
                    Suscripción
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
                aria-label="Marcar como no leído no disponible: Mailpit v1.34.1 no guarda el estado no leído"
                title="No disponible: Mailpit v1.34.1 no guarda el estado no leído"
                className="cursor-not-allowed opacity-50"
                onClick={(event) => event.preventDefault()}
              >
                <Mail />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Mailpit v1.34.1 no guarda el estado no leído.
            </TooltipContent>
          </Tooltip>
        ) : (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Marcar como leído"
            title="Marcar como leído"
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
              aria-label="Más acciones del mensaje"
              title="Más acciones"
            >
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem asChild>
              <a href={rawUrl(messageId)} download>
                <Download />
                Descargar .eml
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href={mailpitMessageUrl(messageId)} target="_blank" rel="noreferrer">
                <ExternalLink />
                Abrir en Mailpit
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <div
              role="none"
              title={relayEnabled ? undefined : RELAY_DISABLED_REASON}
            >
              <DropdownMenuItem
                disabled={!relayEnabled}
                title={relayEnabled ? undefined : RELAY_DISABLED_REASON}
                onSelect={() => onRelease?.(messageId)}
              >
                <Send />
                Reenviar a SMTP…
              </DropdownMenuItem>
            </div>
            <DropdownMenuItem
              aria-pressed={inspectorOpen}
              onSelect={onOpenInspector}
            >
              <PanelRight />
              Inspector
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Eliminar mensaje"
          title="Eliminar mensaje"
          onClick={onRequestDelete}
        >
          <Trash2 />
        </Button>
      </div>
    </header>
  )
}
