import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import { MailpitError } from '@/api/http'
import { useI18n } from '@/app/i18n-context'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { useInfo } from '@/features/instance/queries'
import { formatSize } from '@/lib/format'
import {
  isProjectTag,
  MAX_MESSAGE_TAGS,
  projectTagsFromCounts,
  tagLabel,
} from '@/lib/tags'
import { AttachmentsField } from './components/AttachmentsField'
import { HeadersField } from './components/HeadersField'
import { RecipientField } from './components/RecipientField'
import { TagField } from './components/TagField'
import { useCreateMessage } from './hooks/useCreateMessage'
import {
  buildSendRequest,
  createEmptyMessageForm,
  createMessageSchema,
  totalAttachmentSize,
  type MessageFormValues,
} from './schema'

const NO_PROJECT = '__none__'

interface CreateMessageSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultProjectTag?: string | null
}

type ContentTab = 'text' | 'html'

export function CreateMessageSheet({
  open,
  onOpenChange,
  defaultProjectTag = null,
}: CreateMessageSheetProps) {
  const navigate = useNavigate()
  const info = useInfo()
  const { locale, t } = useI18n()
  const { mutateAsync, isPending, error, reset: resetMutation } = useCreateMessage()
  const [contentTab, setContentTab] = useState<ContentTab>('text')
  const [attachmentsReading, setAttachmentsReading] = useState(false)

  const projectTags = useMemo(
    () => projectTagsFromCounts(info.data?.Tags, locale),
    [info.data?.Tags, locale],
  )
  const otherTagSuggestions = useMemo(
    () =>
      Object.keys(info.data?.Tags ?? {})
        .filter((tag) => !isProjectTag(tag))
        .sort((a, b) => a.localeCompare(b, locale)),
    [info.data?.Tags, locale],
  )

  const schema = useMemo(
    () => createMessageSchema(projectTags, t),
    [projectTags, t],
  )
  const form = useForm<MessageFormValues>({
    resolver: zodResolver(schema),
    defaultValues: createEmptyMessageForm(defaultProjectTag ?? ''),
  })
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    reset,
    watch,
  } = form

  const project = watch('project')
  const tags = watch('tags')
  const attachments = watch('attachments')
  const tagCount = tags.length + (project ? 1 : 0)
  const contentError = errors.text?.message ?? errors.html?.message
  const errorStatus = error instanceof MailpitError ? error.status : null
  const attachmentSize = totalAttachmentSize(attachments)

  useEffect(() => {
    if (!open) return
    reset(createEmptyMessageForm(defaultProjectTag ?? ''))
    resetMutation()
    setContentTab('text')
    setAttachmentsReading(false)
  }, [open, defaultProjectTag, reset, resetMutation])

  const close = () => {
    if (!isPending) onOpenChange(false)
  }

  const submit = handleSubmit(async (values) => {
    try {
      const result = await mutateAsync(buildSendRequest(values))
      onOpenChange(false)
      toast.success(t('composer.toast.created'), {
        action: {
          label: t('composer.toast.view'),
          onClick: () => navigate(`/?id=${encodeURIComponent(result.ID)}`),
        },
      })
    } catch {
      // The mutation error renders inside the sheet and the form is preserved.
    }
  })

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next && isPending) return
        onOpenChange(next)
      }}
    >
      <SheetContent
        side="right"
        className="w-full gap-0 bg-background p-0 data-[side=right]:sm:max-w-[720px]"
      >
        <form
          noValidate
          aria-busy={isPending}
          onSubmit={(event) => void submit(event)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <SheetHeader className="gap-1 border-b border-border-soft p-6 pr-12">
            <SheetTitle>{t('composer.title')}</SheetTitle>
            <SheetDescription>{t('composer.subtitle')}</SheetDescription>
          </SheetHeader>

          <div className="min-h-0 flex-1 overflow-y-auto p-6">
            <div className="space-y-6">
              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">
                  {t('composer.recipients.legend')}
                </legend>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('composer.recipients.description')}
                </p>

                <div className="space-y-1.5">
                  <Label htmlFor="composer-from">From</Label>
                  <Input
                    id="composer-from"
                    type="email"
                    autoComplete="email"
                    placeholder={t('composer.from.placeholder')}
                    aria-invalid={errors.from ? true : undefined}
                    aria-describedby={
                      errors.from
                        ? 'composer-from-hint composer-from-error'
                        : 'composer-from-hint'
                    }
                    {...register('from')}
                  />
                  <p
                    id="composer-from-hint"
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    {t('composer.from.hint')}
                  </p>
                  {errors.from ? (
                    <p
                      id="composer-from-error"
                      role="alert"
                      className="text-xs text-destructive"
                    >
                      {errors.from.message}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Controller
                    control={control}
                    name="to"
                    render={({ field }) => (
                      <RecipientField
                        id="composer-to"
                        label="To"
                        value={field.value}
                        onChange={field.onChange}
                        error={errors.to?.message}
                        hint={t('composer.recipients.hint')}
                        placeholder={t('composer.recipients.toPlaceholder')}
                      />
                    )}
                  />
                  <Controller
                    control={control}
                    name="cc"
                    render={({ field }) => (
                      <RecipientField
                        id="composer-cc"
                        label="Cc"
                        value={field.value}
                        onChange={field.onChange}
                        error={errors.cc?.message}
                        placeholder={t('composer.recipients.ccPlaceholder')}
                      />
                    )}
                  />
                  <Controller
                    control={control}
                    name="bcc"
                    render={({ field }) => (
                      <RecipientField
                        id="composer-bcc"
                        label="Bcc"
                        value={field.value}
                        onChange={field.onChange}
                        error={errors.bcc?.message}
                        placeholder={t('composer.recipients.bccPlaceholder')}
                      />
                    )}
                  />
                  <Controller
                    control={control}
                    name="replyTo"
                    render={({ field }) => (
                      <RecipientField
                        id="composer-reply-to"
                        label="Reply-To"
                        value={field.value}
                        onChange={field.onChange}
                        error={errors.replyTo?.message}
                        placeholder={t('composer.recipients.replyToPlaceholder')}
                      />
                    )}
                  />
                </div>
              </fieldset>

              <Separator />

              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">
                  {t('composer.content.legend')}
                </legend>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('composer.content.description')}
                </p>

                <Tabs
                  value={contentTab}
                  onValueChange={(value) => setContentTab(value as ContentTab)}
                >
                  <TabsList aria-label={t('composer.content.format')}>
                    <TabsTrigger value="text">
                      {t('composer.content.text')}
                    </TabsTrigger>
                    <TabsTrigger value="html">HTML</TabsTrigger>
                  </TabsList>

                  <TabsContent
                    value="text"
                    forceMount
                    className="mt-2 data-[state=inactive]:hidden"
                  >
                    <Label htmlFor="composer-text" className="mb-1.5">
                      {t('composer.content.text')}
                    </Label>
                    <Textarea
                      id="composer-text"
                      rows={8}
                      placeholder={t('composer.content.textPlaceholder')}
                      aria-invalid={contentError ? true : undefined}
                      aria-describedby={
                        contentError ? 'composer-content-error' : undefined
                      }
                      {...register('text')}
                    />
                  </TabsContent>

                  <TabsContent
                    value="html"
                    forceMount
                    className="mt-2 data-[state=inactive]:hidden"
                  >
                    <Label htmlFor="composer-html" className="mb-1.5">
                      HTML
                    </Label>
                    <Textarea
                      id="composer-html"
                      rows={10}
                      spellCheck={false}
                      placeholder={t('composer.content.htmlPlaceholder')}
                      className="font-mono text-xs"
                      aria-invalid={contentError ? true : undefined}
                      aria-describedby={
                        contentError ? 'composer-content-error' : undefined
                      }
                      {...register('html')}
                    />
                  </TabsContent>
                </Tabs>

                {contentError ? (
                  <p
                    id="composer-content-error"
                    role="alert"
                    className="text-xs text-destructive"
                  >
                    {contentError}
                  </p>
                ) : null}

                <div className="space-y-1.5">
                  <Label htmlFor="composer-subject">Subject</Label>
                  <Input
                    id="composer-subject"
                    placeholder={t('composer.subject.placeholder')}
                    autoComplete="off"
                    {...register('subject')}
                  />
                </div>
              </fieldset>

              <Separator />

              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">
                  {t('composer.metadata.legend')}
                </legend>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('composer.metadata.descriptionBefore')}{' '}
                  <span className="font-mono">wb.project.*</span>{' '}
                  {t('composer.metadata.descriptionAfter')}
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="composer-project">
                      {t('composer.project.label')}
                    </Label>
                    <Controller
                      control={control}
                      name="project"
                      render={({ field }) => (
                        <Select
                          value={field.value || NO_PROJECT}
                          onValueChange={(value) =>
                            field.onChange(value === NO_PROJECT ? '' : value)
                          }
                        >
                          <SelectTrigger
                            id="composer-project"
                            className="w-full"
                            aria-invalid={errors.project ? true : undefined}
                            aria-describedby={
                              errors.project
                                ? 'composer-project-error'
                                : undefined
                            }
                          >
                            <SelectValue placeholder={t('composer.project.none')} />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NO_PROJECT}>
                              {t('composer.project.none')}
                            </SelectItem>
                            {projectTags.map((tag) => (
                              <SelectItem key={tag} value={tag}>
                                {tagLabel(tag)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                    {errors.project ? (
                      <p
                        id="composer-project-error"
                        role="alert"
                        className="text-xs text-destructive"
                      >
                        {errors.project.message}
                      </p>
                    ) : null}
                  </div>

                  <Controller
                    control={control}
                    name="tags"
                    render={({ field }) => (
                      <TagField
                        id="composer-tags"
                        label={t('composer.tags.label')}
                        value={field.value}
                        onChange={field.onChange}
                        suggestions={otherTagSuggestions}
                        projectTag={project}
                        error={errors.tags?.message}
                        hint={t('composer.tags.hint', { max: MAX_MESSAGE_TAGS })}
                        disabled={isPending}
                      />
                    )}
                  />
                </div>
              </fieldset>

              <Separator />

              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">Headers</legend>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('composer.headers.description')}
                </p>
                <Controller
                  control={control}
                  name="headers"
                  render={({ field }) => (
                    <HeadersField
                      id="composer-headers"
                      value={field.value}
                      onChange={field.onChange}
                      disabled={isPending}
                    />
                  )}
                />
              </fieldset>

              <Separator />

              <fieldset className="space-y-3">
                <legend className="text-sm font-semibold">
                  {t('composer.attachments.legend')}
                </legend>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {t('composer.attachments.description')}
                </p>
                <Controller
                  control={control}
                  name="attachments"
                  render={({ field }) => (
                    <AttachmentsField
                      id="composer-attachments"
                      value={field.value}
                      onChange={field.onChange}
                      onReadingChange={setAttachmentsReading}
                      disabled={isPending}
                    />
                  )}
                />
              </fieldset>

              {error ? (
                <Alert
                  variant={errorStatus === 503 ? 'default' : 'destructive'}
                  className={
                    errorStatus === 503
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                      : undefined
                  }
                >
                  <AlertTitle>{t('composer.error.title')}</AlertTitle>
                  <AlertDescription>
                    {describeMailpitError(error, undefined, t)}
                    {errorStatus === 413 && attachmentSize > 0 ? (
                      <p className="mt-1 font-mono text-[11px]">
                        {t('composer.error.attachmentsSize', {
                          size: formatSize(attachmentSize),
                        })}
                      </p>
                    ) : null}
                  </AlertDescription>
                </Alert>
              ) : null}
            </div>
          </div>

          <SheetFooter className="flex-row items-center justify-between gap-3 border-t border-border-soft bg-background p-4 sm:p-6">
            <span
              className="font-mono text-[11px] text-muted-foreground tabular-nums"
              aria-live="polite"
            >
              {t('composer.tags.counter', {
                count: tagCount,
                max: MAX_MESSAGE_TAGS,
              })}
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={close} disabled={isPending}>
                {t('common.cancel')}
              </Button>
              <Button
                type="submit"
                disabled={isPending || attachmentsReading}
                aria-busy={isPending}
              >
                {isPending ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    {t('composer.submitting')}
                  </>
                ) : attachmentsReading ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    {t('composer.attachmentsReading')}
                  </>
                ) : (
                  t('composer.submit')
                )}
              </Button>
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
