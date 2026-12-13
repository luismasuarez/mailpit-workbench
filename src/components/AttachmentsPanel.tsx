import { useState } from 'react'
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  File,
  MoreHorizontal,
  Paperclip,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { attachmentThumbUrl, attachmentUrl } from '@/api/urls'
import type {
  MailpitAttachment,
  MailpitAttachmentChecksums,
} from '@/api/types'
import { useI18n } from '@/app/i18n-context'
import { formatSize } from '@/lib/format'

interface ChecksumEntry {
  key: keyof MailpitAttachmentChecksums
  label: string
  value: string
}

function checksumEntries(checksums: MailpitAttachmentChecksums): ChecksumEntry[] {
  const entries: ChecksumEntry[] = [
    { key: 'MD5', label: 'MD5', value: checksums.MD5 },
    { key: 'SHA1', label: 'SHA1', value: checksums.SHA1 },
    { key: 'SHA256', label: 'SHA256', value: checksums.SHA256 },
  ]
  return entries.filter((entry) => entry.value.length > 0)
}

function preferredChecksum(checksums: MailpitAttachmentChecksums): string {
  return checksums.SHA256 || checksums.SHA1 || checksums.MD5
}

function isImage(contentType: string): boolean {
  return contentType.toLowerCase().startsWith('image/')
}

function isPdf(contentType: string): boolean {
  return contentType.toLowerCase() === 'application/pdf'
}

function isPlainText(contentType: string): boolean {
  const type = contentType.toLowerCase()
  if (type === 'text/html' || type === 'application/xhtml+xml') return false
  return (
    type.startsWith('text/') ||
    type === 'application/json' ||
    type === 'application/xml'
  )
}

function attachmentName(attachment: MailpitAttachment, fallback: string): string {
  return attachment.FileName || fallback
}

function AttachmentThumb({
  attachment,
  messageId,
}: {
  attachment: MailpitAttachment
  messageId: string
}) {
  const [broken, setBroken] = useState(false)
  const image = isImage(attachment.ContentType)

  return (
    <span
      className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-muted/50"
      aria-hidden="true"
    >
      {image && !broken ? (
        <img
          src={attachmentThumbUrl(messageId, attachment.PartID)}
          alt=""
          loading="lazy"
          className="size-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <File className="size-4 text-muted-foreground" />
      )}
    </span>
  )
}

interface AttachmentPreviewProps {
  attachment: MailpitAttachment
  messageId: string
  copiedKey: string | null
  onCopyChecksum: (value: string, key: string) => void
}

function AttachmentPreview({
  attachment,
  messageId,
  copiedKey,
  onCopyChecksum,
}: AttachmentPreviewProps) {
  const { t } = useI18n()
  const name = attachmentName(attachment, t('message.attachmentFallback'))
  const href = attachmentUrl(messageId, attachment.PartID)
  const entries = checksumEntries(attachment.Checksums)
  const image = isImage(attachment.ContentType)
  const pdf = isPdf(attachment.ContentType)
  const text = isPlainText(attachment.ContentType)

  return (
    <>
      <SheetHeader className="shrink-0 border-b border-border px-4 py-3 pr-10">
        <SheetTitle className="truncate" title={name}>
          {name}
        </SheetTitle>
        <SheetDescription className="font-mono text-[11px]">
          {attachment.ContentType || 'application/octet-stream'} · {formatSize(attachment.Size)}
        </SheetDescription>
      </SheetHeader>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[var(--wb-surface-inset)] p-4">
          {image ? (
            <img
              src={href}
              alt={t('message.attachments.previewOfNamed', { name })}
              className="max-h-full max-w-full object-contain"
            />
          ) : pdf || text ? (
            <iframe
              src={href}
              title={t('message.attachments.previewOfNamed', { name })}
              sandbox=""
              referrerPolicy="no-referrer"
              className="size-full min-h-[45vh] rounded-md border border-border bg-white"
            />
          ) : (
            <Empty className="border-0">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <EyeOff />
                </EmptyMedia>
                <EmptyTitle>{t('message.attachments.noPreviewTitle')}</EmptyTitle>
                <EmptyDescription>
                  {t('message.attachments.noPreviewDescription')}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        </div>

        <div className="shrink-0 border-t border-border px-4 py-3">
          <p className="mb-2 font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
            {t('message.attachments.integrity')}
          </p>
          {entries.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">
              {t('message.attachments.noChecksums')}
            </p>
          ) : (
            <dl className="space-y-1">
              {entries.map((entry) => {
                const copyKey = `${attachment.PartID}-${entry.key}`
                const copied = copiedKey === copyKey
                return (
                  <div key={entry.key} className="flex min-w-0 items-center gap-2">
                    <dt className="w-14 shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                      {entry.label}
                    </dt>
                    <dd
                      className="min-w-0 flex-1 truncate font-mono text-[11px]"
                      title={entry.value}
                    >
                      {entry.value}
                    </dd>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={
                        copied
                          ? t('message.attachments.copiedNamed', { label: entry.label })
                          : t('message.attachments.copyNamed', { label: entry.label })
                      }
                      title={
                        copied
                          ? t('message.attachments.copied')
                          : t('message.attachments.copyNamed', { label: entry.label })
                      }
                      onClick={() => onCopyChecksum(entry.value, copyKey)}
                    >
                      {copied ? <Check /> : <Copy />}
                    </Button>
                  </div>
                )
              })}
            </dl>
          )}
        </div>
      </div>

      <SheetFooter className="shrink-0 flex-row justify-end border-t border-border px-4 py-3">
        <Button asChild variant="outline">
          <a href={href} download>
            <Download data-icon="inline-start" />
            {t('message.attachments.downloadNamed', { name })}
          </a>
        </Button>
      </SheetFooter>
    </>
  )
}

export interface AttachmentsPanelProps {
  messageId: string
  attachments: MailpitAttachment[]
}

export function AttachmentsPanel({ messageId, attachments }: AttachmentsPanelProps) {
  const { t } = useI18n()
  const [preview, setPreview] = useState<MailpitAttachment | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  function openPreview(attachment: MailpitAttachment) {
    setPreview(attachment)
    setPreviewOpen(true)
  }

  async function copyChecksum(value: string, key: string) {
    if (!navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 1500)
    } catch {
      // Clipboard access can be blocked; the checksum stays visible in the sheet.
    }
  }

  if (attachments.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-4">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Paperclip />
            </EmptyMedia>
            <EmptyTitle>{t('message.attachments.emptyTitle')}</EmptyTitle>
            <EmptyDescription>
              {t('message.attachments.emptyDescription')}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  return (
    <>
      <ul className="max-h-full overflow-y-auto">
        {attachments.map((attachment) => {
          const name = attachmentName(
            attachment,
            t('message.attachmentFallback'),
          )
          const checksum = preferredChecksum(attachment.Checksums)
          return (
            <li
              key={attachment.PartID}
              className="flex h-14 items-center gap-3 border-b border-border px-3 last:border-0"
            >
              <AttachmentThumb attachment={attachment} messageId={messageId} />

              <button
                type="button"
                className="min-w-0 flex-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={t('message.attachments.previewNamed', { name })}
                onClick={() => openPreview(attachment)}
              >
                <span className="block truncate text-sm" title={name}>
                  {name}
                </span>
                <span className="block truncate font-mono text-[11px] text-muted-foreground">
                  {attachment.ContentType || 'application/octet-stream'} ·{' '}
                  {formatSize(attachment.Size)}
                </span>
              </button>

              <Button asChild variant="ghost" size="icon-xs">
                <a
                  href={attachmentUrl(messageId, attachment.PartID)}
                  download
                  aria-label={t('message.attachments.downloadNamed', { name })}
                  title={t('message.attachments.downloadNamed', { name })}
                >
                  <Download />
                </a>
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t('message.attachments.actionsNamed', { name })}
                    title={t('message.attachments.actionsNamed', { name })}
                  >
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuItem onSelect={() => openPreview(attachment)}>
                    <Eye />
                    {t('message.attachments.preview')}
                  </DropdownMenuItem>
                  {checksum ? (
                    <DropdownMenuItem
                      title={t('message.attachments.copyChecksumTitle')}
                      onSelect={() => void copyChecksum(checksum, attachment.PartID)}
                    >
                      <Copy />
                      {t('message.attachments.copyChecksum')}
                    </DropdownMenuItem>
                  ) : null}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <a href={attachmentUrl(messageId, attachment.PartID)} download>
                      <Download />
                      {t('message.attachments.download')}
                    </a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          )
        })}
      </ul>

      <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
        <SheetContent
          side="right"
          className="w-full gap-0 bg-card p-0 data-[side=right]:sm:max-w-[640px]"
        >
          {preview ? (
            <AttachmentPreview
              attachment={preview}
              messageId={messageId}
              copiedKey={copiedKey}
              onCopyChecksum={(value, key) => void copyChecksum(value, key)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  )
}
