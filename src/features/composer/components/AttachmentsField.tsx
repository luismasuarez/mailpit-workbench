import { useEffect, useRef, useState } from 'react'
import {
  FileText,
  ImageIcon,
  Loader2,
  Paperclip,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useI18n } from '@/app/i18n-context'
import { formatSize } from '@/lib/format'
import {
  contentIdFromFileName,
  isImageContentType,
  totalAttachmentSize,
  type ComposerAttachment,
} from '../schema'

interface AttachmentsFieldProps {
  id: string
  value: ComposerAttachment[]
  onChange: (value: ComposerAttachment[]) => void
  onReadingChange?: (reading: boolean) => void
  disabled?: boolean
}

let attachmentSequence = 0

function createAttachmentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  attachmentSequence += 1
  return `attachment-${Date.now()}-${attachmentSequence}`
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('FileReader did not return a data URL.'))
      }
    }
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el archivo.'))
    reader.readAsDataURL(file)
  })
}

function createAttachment(file: File, content: string): ComposerAttachment {
  const contentType = file.type || 'application/octet-stream'

  return {
    id: createAttachmentId(),
    name: file.name,
    contentType,
    size: file.size,
    content,
    inline: false,
    contentId: contentIdFromFileName(file.name),
  }
}

export function AttachmentsField({
  id,
  value,
  onChange,
  onReadingChange,
  disabled = false,
}: AttachmentsFieldProps) {
  const { plural, t } = useI18n()
  const [reading, setReading] = useState(false)
  const [readError, setReadError] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const valueRef = useRef(value)
  const activeRef = useRef(true)

  useEffect(() => {
    valueRef.current = value
  }, [value])

  useEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
      onReadingChange?.(false)
    }
  }, [onReadingChange])

  async function addFiles(files: File[]) {
    if (files.length === 0) return

    setReadError(false)
    setReading(true)
    onReadingChange?.(true)

    try {
      const settled = await Promise.allSettled(
        files.map(async (file) => {
          const content = await readFileAsDataUrl(file)
          return createAttachment(file, content)
        }),
      )

      if (!activeRef.current) return

      const readable = settled.flatMap((result) =>
        result.status === 'fulfilled' ? [result.value] : [],
      )

      if (readable.length > 0) {
        onChange([...valueRef.current, ...readable])
      }
      if (readable.length < settled.length) {
        setReadError(true)
      }
    } finally {
      if (activeRef.current) {
        setReading(false)
        onReadingChange?.(false)
      }
    }
  }

  function updateAttachment(index: number, patch: Partial<ComposerAttachment>) {
    onChange(
      value.map((attachment, currentIndex) =>
        currentIndex === index ? { ...attachment, ...patch } : attachment,
      ),
    )
  }

  function removeAttachment(index: number) {
    onChange(value.filter((_, currentIndex) => currentIndex !== index))
    addButtonRef.current?.focus()
  }

  const totalSize = totalAttachmentSize(value)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-input p-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
          <Paperclip className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{t('composer.attachments.files')}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {t('composer.attachments.fieldDescription')}
          </p>
        </div>
        <Button
          ref={addButtonRef}
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || reading}
          onClick={() => fileInputRef.current?.click()}
        >
          {reading ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              {t('composer.attachments.reading')}
            </>
          ) : (
            t('composer.attachments.add')
          )}
        </Button>
        <input
          ref={fileInputRef}
          id={`${id}-input`}
          type="file"
          multiple
          tabIndex={-1}
          disabled={disabled || reading}
          aria-label={t('composer.attachments.select')}
          className="sr-only"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? [])
            event.currentTarget.value = ''
            void addFiles(files)
          }}
        />
      </div>

      {value.length > 0 ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
            <span>{plural('composer.attachments.count', value.length)}</span>
            <span className="tabular-nums" aria-live="polite">
              {t('composer.attachments.total', { size: formatSize(totalSize) })}
            </span>
          </div>

          <ul
            className="max-h-[200px] space-y-2 overflow-y-auto"
            aria-label={t('composer.attachments.selected')}
          >
            {value.map((attachment, index) => {
              const image = isImageContentType(attachment.contentType)
              const inlineId = `${id}-${attachment.id}-inline`
              const inlineHintId = `${id}-${attachment.id}-inline-hint`
              const contentIdInputId = `${id}-${attachment.id}-content-id`
              const contentIdHintId = `${id}-${attachment.id}-content-id-hint`
              const contentIdErrorId = `${id}-${attachment.id}-content-id-error`
              const contentIdError =
                attachment.inline && !attachment.contentId.trim()
                  ? t('composer.error.contentIdRequired')
                  : undefined

              return (
                <li key={attachment.id} className="rounded-lg border border-border p-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
                      {image ? (
                        <ImageIcon className="size-4" aria-hidden="true" />
                      ) : (
                        <FileText className="size-4" aria-hidden="true" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm" title={attachment.name}>
                        {attachment.name}
                      </p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {attachment.contentType} · {formatSize(attachment.size)}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('composer.attachments.remove', {
                        name: attachment.name,
                      })}
                      onClick={() => removeAttachment(index)}
                      disabled={disabled}
                    >
                      <X aria-hidden="true" />
                    </Button>
                  </div>

                  {image ? (
                    <div className="mt-3 space-y-2 border-t border-border-soft pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Switch
                          id={inlineId}
                          checked={attachment.inline}
                          disabled={disabled}
                          aria-describedby={inlineHintId}
                          onCheckedChange={(checked) =>
                            updateAttachment(index, {
                              inline: checked,
                              contentId:
                                attachment.contentId.trim() ||
                                contentIdFromFileName(attachment.name),
                            })
                          }
                        />
                        <Label htmlFor={inlineId}>Inline</Label>
                        <span
                          id={inlineHintId}
                          className="text-xs text-muted-foreground"
                        >
                          {t('composer.attachments.inlineHintBefore')}{' '}
                          <span className="font-mono">cid:</span>
                          {t('composer.attachments.inlineHintAfter')}
                        </span>
                      </div>

                      {attachment.inline ? (
                        <div className="space-y-1">
                          <Label htmlFor={contentIdInputId} className="text-xs">
                            ContentID
                          </Label>
                          <Input
                            id={contentIdInputId}
                            value={attachment.contentId}
                            disabled={disabled}
                            autoComplete="off"
                            spellCheck={false}
                            aria-invalid={contentIdError ? true : undefined}
                            aria-describedby={[
                              contentIdHintId,
                              contentIdError ? contentIdErrorId : null,
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            onChange={(event) =>
                              updateAttachment(index, {
                                contentId: event.target.value,
                              })
                            }
                            className="h-7 font-mono text-xs"
                          />
                          <p
                            id={contentIdHintId}
                            className="text-xs leading-relaxed text-muted-foreground"
                          >
                            {t('composer.attachments.contentIdHintBefore')}{' '}
                            <span className="font-mono">
                              cid:{attachment.contentId.trim() || '…'}
                            </span>
                            {t('composer.attachments.contentIdHintAfter')}
                          </p>
                          {contentIdError ? (
                            <p
                              id={contentIdErrorId}
                              role="alert"
                              className="text-xs text-destructive"
                            >
                              {contentIdError}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t('composer.attachments.empty')}
        </p>
      )}

      {readError ? (
        <p role="alert" className="text-xs text-destructive">
          {t('composer.attachments.readError')}
        </p>
      ) : null}
    </div>
  )
}
