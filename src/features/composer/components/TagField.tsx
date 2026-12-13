import { useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '@/app/i18n-context'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isProjectTag, MAX_MESSAGE_TAGS } from '@/lib/tags'

interface TagFieldProps {
  id: string
  label: string
  value: string[]
  onChange: (value: string[]) => void
  suggestions: string[]
  projectTag: string
  error?: string
  hint?: string
  disabled?: boolean
}

export function TagField({
  id,
  label,
  value,
  onChange,
  suggestions,
  projectTag,
  error,
  hint,
  disabled = false,
}: TagFieldProps) {
  const { t } = useI18n()
  const [draft, setDraft] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const totalTags = value.length + (projectTag ? 1 : 0)
  const message = localError ?? error
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy =
    [hint ? hintId : null, message ? errorId : null].filter(Boolean).join(' ') ||
    undefined

  const visibleSuggestions = useMemo(() => {
    const query = draft.trim().toLowerCase()
    return suggestions
      .filter(
        (tag) =>
          !value.includes(tag) &&
          (!query || tag.toLowerCase().includes(query)),
      )
      .slice(0, 8)
  }, [draft, suggestions, value])

  function add(raw: string) {
    const tag = raw.trim().replace(/,$/, '')
    if (!tag) return

    if (isProjectTag(tag)) {
      setLocalError(t('composer.error.projectTag'))
      return
    }
    if (value.some((current) => current.toLowerCase() === tag.toLowerCase())) {
      setDraft('')
      setLocalError(null)
      return
    }
    if (totalTags >= MAX_MESSAGE_TAGS) {
      setLocalError(t('composer.error.tagsMax', { max: MAX_MESSAGE_TAGS }))
      return
    }

    onChange([...value, tag])
    setDraft('')
    setLocalError(null)
    inputRef.current?.focus()
  }

  function remove(tag: string) {
    onChange(value.filter((current) => current !== tag))
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div
        className={cn(
          'flex min-h-8 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-1 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30',
          message && 'border-destructive dark:border-destructive/50',
          disabled && 'opacity-50',
        )}
      >
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 py-0.5 pr-0.5 pl-1.5 font-mono text-[11px] text-foreground"
          >
            {tag}
            <button
              type="button"
              disabled={disabled}
              aria-label={t('composer.tags.remove', { tag })}
              onClick={() => remove(tag)}
              className="inline-flex size-4 items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </span>
        ))}
        <Input
          id={id}
          ref={inputRef}
          value={draft}
          disabled={disabled}
          onChange={(event) => {
            setDraft(event.target.value)
            if (localError) setLocalError(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              add(draft)
              return
            }
            if (event.key === 'Backspace' && draft.length === 0 && value.length > 0) {
              event.preventDefault()
              onChange(value.slice(0, -1))
            }
          }}
          onBlur={() => {
            if (draft.trim()) add(draft)
          }}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy}
          placeholder={t('composer.tags.placeholder')}
          autoComplete="off"
          className="h-6 min-w-24 flex-1 border-0 bg-transparent px-1 py-0 text-sm shadow-none focus-visible:border-0 focus-visible:ring-0 dark:bg-transparent"
        />
      </div>
      {hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {message ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {message}
        </p>
      ) : null}
      {visibleSuggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
            {t('composer.tags.suggestions')}
          </span>
          {visibleSuggestions.map((tag) => (
            <button
              key={tag}
              type="button"
              disabled={disabled}
              onClick={() => add(tag)}
              className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none"
            >
              {tag}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
