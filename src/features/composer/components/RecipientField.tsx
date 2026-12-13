import { useRef, useState } from 'react'
import { X } from 'lucide-react'
import { useI18n } from '@/app/i18n-context'
import { cn } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isValidEmail } from '../schema'

interface RecipientFieldProps {
  id: string
  label: string
  value: string[]
  onChange: (value: string[]) => void
  error?: string
  hint?: string
  placeholder?: string
}

export function RecipientField({
  id,
  label,
  value,
  onChange,
  error,
  hint,
  placeholder,
}: RecipientFieldProps) {
  const { t } = useI18n()
  const [draft, setDraft] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const message = localError ?? error
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy =
    [hint ? hintId : null, message ? errorId : null].filter(Boolean).join(' ') ||
    undefined

  function commit(raw: string) {
    const email = raw.trim().replace(/,$/, '')
    if (!email) return

    if (!isValidEmail(email)) {
      setLocalError(t('composer.error.emailInvalid'))
      return
    }

    setLocalError(null)
    setDraft('')
    if (value.some((current) => current.toLowerCase() === email.toLowerCase())) return
    onChange([...value, email])
  }

  function remove(email: string) {
    onChange(value.filter((current) => current !== email))
    inputRef.current?.focus()
  }

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div
        className={cn(
          'flex min-h-8 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-transparent px-2 py-1 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30',
          message && 'border-destructive dark:border-destructive/50',
        )}
      >
        {value.map((email) => (
          <span
            key={email}
            className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/50 py-0.5 pr-0.5 pl-1.5 font-mono text-[11px] text-foreground"
          >
            {email}
            <button
              type="button"
              aria-label={t('composer.recipients.remove', { email })}
              onClick={() => remove(email)}
              className="inline-flex size-4 items-center justify-center rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <X className="size-3" aria-hidden="true" />
            </button>
          </span>
        ))}
        <Input
          id={id}
          ref={inputRef}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value)
            if (localError) setLocalError(null)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              commit(draft)
              return
            }
            if (event.key === 'Backspace' && draft.length === 0 && value.length > 0) {
              event.preventDefault()
              onChange(value.slice(0, -1))
            }
          }}
          onBlur={() => {
            if (draft.trim()) commit(draft)
          }}
          aria-invalid={message ? true : undefined}
          aria-describedby={describedBy}
          placeholder={placeholder}
          autoComplete="off"
          inputMode="email"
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
    </div>
  )
}
