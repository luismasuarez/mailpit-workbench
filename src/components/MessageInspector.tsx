import { Paperclip } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { usePreferences } from '@/app/preferences-context'
import { UnsubscribeSection } from '@/components/UnsubscribeSection'
import { addressLine, addressName, formatFullDate, formatSize, pluralize } from '@/lib/format'
import { attachmentUrl } from '@/api/urls'
import type {
  MailpitAttachment,
  MailpitMessageDetail,
  MailpitMessageSummary,
} from '@/api/types'
import { projectTag, tagColor, tagLabel } from '@/lib/tags'

export interface MessageInspectorProps {
  summary: MailpitMessageSummary | null
  detail: MailpitMessageDetail | null
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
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
    <div className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5">
      <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate font-mono text-[11px]">
        {attachment.FileName || 'Adjunto'} · {formatSize(attachment.Size)}
      </span>
      <Button asChild variant="ghost" size="xs">
        <a href={attachmentUrl(messageId, attachment.PartID)} download>
          Descargar
        </a>
      </Button>
    </div>
  )
}

export function MessageInspector({ summary, detail }: MessageInspectorProps) {
  const { preferences } = usePreferences()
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
  const otherTags = tags.filter((item) => item !== tag)
  const senderName = addressName(from)

  return (
    <>
      <SheetHeader className="border-b border-border px-4 py-3 pr-10">
        <SheetTitle>Inspector</SheetTitle>
        <SheetDescription className="font-mono text-[10px]">{messageId}</SheetDescription>
      </SheetHeader>

      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-4 p-4">
          <div className="flex items-center gap-2">
            <Avatar size="sm">
              <AvatarFallback>{initials(senderName)}</AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{senderName}</span>
              <span className="block truncate font-mono text-[11px] text-muted-foreground">
                {from?.Address ?? '—'}
              </span>
            </span>
          </div>

          <Separator />

          <dl className="grid grid-cols-[72px_minmax(0,1fr)] gap-y-2 text-xs">
            <dt className="text-muted-foreground">Para</dt>
            <dd className="truncate font-mono" title={addressLine(to)}>
              {addressLine(to)}
            </dd>
            {cc.length > 0 ? (
              <>
                <dt className="text-muted-foreground">Cc</dt>
                <dd className="truncate font-mono" title={addressLine(cc)}>
                  {addressLine(cc)}
                </dd>
              </>
            ) : null}
            <dt className="text-muted-foreground">Fecha</dt>
            <dd>{formatFullDate(date, preferences.timeZone)}</dd>
            <dt className="text-muted-foreground">Tamaño</dt>
            <dd className="font-mono">{formatSize(size)}</dd>
            <dt className="text-muted-foreground">Message-ID</dt>
            <dd className="truncate font-mono" title={messageID}>
              {messageID || '—'}
            </dd>
            <dt className="text-muted-foreground">Return-Path</dt>
            <dd className="truncate font-mono">{detail?.ReturnPath || '—'}</dd>
          </dl>

          <Separator />

          <section>
            <p className="mb-2 font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
              Tags
            </p>
            <div className="flex flex-wrap gap-1">
              {tag ? (
                <Badge variant="outline" className="gap-1 font-mono text-[10px] font-normal">
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: tagColor(tag) }}
                  />
                  {tagLabel(tag)}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-[10px] font-normal text-muted-foreground">
                  Sin proyecto
                </Badge>
              )}
              {otherTags.map((item) => (
                <Badge key={item} variant="secondary" className="font-mono text-[10px] font-normal">
                  {item}
                </Badge>
              ))}
            </div>
          </section>

          {detail?.ListUnsubscribe.Header ? (
            <>
              <Separator />
              <UnsubscribeSection data={detail.ListUnsubscribe} />
            </>
          ) : null}

          <Separator />

          <section>
            <p className="mb-2 font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
              Adjuntos
            </p>
            {attachments.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sin archivos adjuntos.</p>
            ) : (
              <div className="space-y-1.5">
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
              <p className="mt-2 font-mono text-[10px] text-muted-foreground">
                {inline.length} {pluralize(inline.length, 'imagen inline', 'imágenes inline')}
              </p>
            ) : null}
          </section>
        </div>
      </ScrollArea>
    </>
  )
}
