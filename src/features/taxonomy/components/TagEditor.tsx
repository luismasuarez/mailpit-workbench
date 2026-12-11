import { useMemo, useRef, useState } from 'react'
import { AlertTriangle, LockKeyhole, Pencil, X } from 'lucide-react'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useInfo } from '@/features/instance/queries'
import {
  isProjectTag,
  MAX_MESSAGE_TAGS,
  projectTag,
  projectTagsFromCounts,
  tagColor,
  tagLabel,
} from '@/lib/tags'
import { cn } from '@/lib/utils'
import { useSetMessageTags } from '../hooks/useSetMessageTags'
import { ReassignProjectDialog } from './ReassignProjectDialog'

export const PROJECT_TAG_EDITOR_ERROR =
  'Los tags wb.project.* se cambian con el diálogo de proyecto.'

export interface TagEditorProps {
  messageId: string
  tags: string[]
}

export function TagEditor({ messageId, tags }: TagEditorProps) {
  const info = useInfo()
  const { mutate, isPending } = useSetMessageTags()
  const [displayTags, setDisplayTags] = useState(tags)
  const [syncedTags, setSyncedTags] = useState(tags)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // The query cache is the source of truth after a mutation settles. Adjust
  // local state during render instead of an effect so a stale draft never wins.
  if (tags !== syncedTags) {
    setSyncedTags(tags)
    setDisplayTags(tags)
  }

  const project = projectTag(displayTags)
  const otherTags = displayTags.filter((tag) => !isProjectTag(tag))
  const projectCatalog = useMemo(
    () => projectTagsFromCounts(info.data?.Tags),
    [info.data?.Tags],
  )
  const projectUnknown =
    project !== null &&
    info.isSuccess &&
    !Object.prototype.hasOwnProperty.call(info.data.Tags, project)

  const suggestions = useMemo(() => {
    const query = draft.trim().toLowerCase()
    return Object.keys(info.data?.Tags ?? {})
      .filter(
        (tag) =>
          !isProjectTag(tag) &&
          !displayTags.includes(tag) &&
          (!query || tag.toLowerCase().includes(query)),
      )
      .sort((a, b) => a.localeCompare(b, 'es'))
      .slice(0, 8)
  }, [draft, displayTags, info.data?.Tags])

  const totalTags = displayTags.length
  const atLimit = totalTags >= MAX_MESSAGE_TAGS
  const inputId = `tag-editor-input-${messageId}`
  const hintId = `tag-editor-hint-${messageId}`
  const errorId = `tag-editor-error-${messageId}`

  const applyTags = (
    nextTags: string[],
    previousTags: string[],
    options: { undoable?: boolean } = {},
  ) => {
    setDisplayTags(nextTags)
    setError(null)
    mutate(
      { ids: [messageId], tags: nextTags },
      {
        onSuccess: () => {
          toast.success('Tags actualizados', {
            duration: 5000,
            action:
              options.undoable === false
                ? undefined
                : {
                    label: 'Deshacer',
                    onClick: () => {
                      applyTags(previousTags, nextTags, { undoable: false })
                    },
                  },
          })
        },
        onError: (cause) => {
          setDisplayTags(previousTags)
          setError(describeMailpitError(cause))
        },
      },
    )
  }

  const add = (raw: string) => {
    const tag = raw.trim().replace(/,$/, '').trim()
    if (!tag) return

    if (isProjectTag(tag)) {
      setError(PROJECT_TAG_EDITOR_ERROR)
      return
    }
    if (atLimit) {
      setError(`Máximo ${MAX_MESSAGE_TAGS} tags por mensaje.`)
      return
    }
    if (displayTags.some((current) => current.toLowerCase() === tag.toLowerCase())) {
      setDraft('')
      setError(null)
      return
    }

    const previous = [...displayTags]
    setDraft('')
    applyTags([...displayTags, tag], previous)
    inputRef.current?.focus()
  }

  const remove = (tag: string) => {
    const previous = [...displayTags]
    applyTags(
      displayTags.filter((current) => current !== tag),
      previous,
    )
    inputRef.current?.focus()
  }

  const disabled = isPending

  return (
    <section className="space-y-2.5" aria-busy={isPending}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
          Tags
        </p>
        <span
          className="font-mono text-[10px] text-muted-foreground"
          aria-live="polite"
        >
          {totalTags}/{MAX_MESSAGE_TAGS}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {project === null ? (
          <ReassignProjectDialog
            messageId={messageId}
            tags={displayTags}
            project={null}
            projectTags={projectCatalog}
            trigger={
              <button
                type="button"
                disabled={disabled}
                className="inline-flex h-6 items-center gap-1 rounded-full border border-border px-2 font-mono text-[10px] text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50"
                aria-label="Sin proyecto. Asignar a un proyecto"
              >
                Sin proyecto
                <span className="text-foreground">Asignar</span>
              </button>
            }
          />
        ) : projectUnknown ? (
          <div className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-[color:var(--wb-warning)]/40 bg-[color:var(--wb-warning)]/10 px-2 py-1.5">
            <AlertTriangle className="size-3.5 shrink-0 text-[color:var(--wb-warning)]" />
            <div className="min-w-0 flex-1" role="status">
              <p className="text-xs font-medium text-[color:var(--wb-warning)]">
                Tag desconocido
              </p>
              <p className="truncate font-mono text-[10px] text-muted-foreground">
                {project} no está en el catálogo de Mailpit
              </p>
            </div>
            <ReassignProjectDialog
              messageId={messageId}
              tags={displayTags}
              project={project}
              projectTags={projectCatalog}
              projectUnknown
              trigger={
                <button
                  type="button"
                  disabled={disabled}
                  className="rounded-md border border-border px-1.5 py-0.5 text-xs outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50"
                >
                  Reparar
                </button>
              }
            />
          </div>
        ) : (
          <ReassignProjectDialog
            messageId={messageId}
            tags={displayTags}
            project={project}
            projectTags={projectCatalog}
            trigger={
              <button
                type="button"
                disabled={disabled}
                className="inline-flex h-6 items-center gap-1 rounded-full border border-border px-2 font-mono text-[10px] outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50"
                aria-label={`Cambiar proyecto: ${tagLabel(project)}`}
                title="Cambiar proyecto"
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: tagColor(project) }}
                />
                {tagLabel(project)}
                <LockKeyhole className="size-3 text-muted-foreground" aria-hidden="true" />
                <Pencil className="size-3 text-muted-foreground" aria-hidden="true" />
              </button>
            }
          />
        )}
      </div>

      {otherTags.length === 0 ? (
        <p className="text-xs text-muted-foreground">Sin otros tags</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {otherTags.map((tag) => (
            <span
              key={tag}
              className="inline-flex h-6 items-center gap-1 rounded-full bg-secondary py-0.5 pr-0.5 pl-2 font-mono text-[10px] text-secondary-foreground"
            >
              {tag}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Quitar tag ${tag}`}
                onClick={() => remove(tag)}
                className="inline-flex size-4 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={inputId} className="text-xs text-muted-foreground">
          Añadir tag
        </Label>
        <Input
          id={inputId}
          ref={inputRef}
          value={draft}
          disabled={disabled || atLimit}
          onChange={(event) => {
            setDraft(event.target.value)
            if (error) setError(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              add(draft)
            }
          }}
          placeholder="tag, otro-tag"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${hintId}${error ? ` ${errorId}` : ''}`}
          className={cn('h-7 text-sm', error && 'border-destructive')}
        />
        <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
          {atLimit
            ? `Máximo ${MAX_MESSAGE_TAGS} tags por mensaje.`
            : 'Enter o coma para añadir. Los tags de proyecto se cambian con el chip de proyecto.'}
        </p>
        {error ? (
          <p id={errorId} role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      {suggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
            Sugerencias
          </span>
          {suggestions.map((tag) => (
            <button
              key={tag}
              type="button"
              disabled={disabled || atLimit}
              onClick={() => add(tag)}
              className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50"
            >
              {tag}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  )
}
