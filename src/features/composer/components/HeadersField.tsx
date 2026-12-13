import { useEffect, useRef } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useI18n } from '@/app/i18n-context'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  RESTRICTED_HEADER_KEYS,
  validateHeaderRows,
  type HeaderRow,
} from '../schema'

interface HeadersFieldProps {
  id: string
  value: HeaderRow[]
  onChange: (value: HeaderRow[]) => void
  disabled?: boolean
}

export function HeadersField({
  id,
  value,
  onChange,
  disabled = false,
}: HeadersFieldProps) {
  const { t } = useI18n()
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const focusIndex = useRef<number | null>(null)
  const errors = validateHeaderRows(value, t)

  useEffect(() => {
    if (focusIndex.current === null) return
    const index = focusIndex.current
    focusIndex.current = null
    const input = document.getElementById(`${id}-${index}-key`)
    if (input instanceof HTMLInputElement) input.focus()
  }, [id, value.length])

  function updateRow(index: number, patch: Partial<HeaderRow>) {
    onChange(
      value.map((row, currentIndex) =>
        currentIndex === index ? { ...row, ...patch } : row,
      ),
    )
  }

  function addRow() {
    focusIndex.current = value.length
    onChange([...value, { key: '', value: '' }])
  }

  function removeRow(index: number) {
    const next = value.filter((_, currentIndex) => currentIndex !== index)
    onChange(next)
    if (next.length === 0) {
      addButtonRef.current?.focus()
    } else {
      focusIndex.current = Math.min(index, next.length - 1)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t('composer.headers.rowsDescription')}
        </p>
        <Button
          ref={addButtonRef}
          type="button"
          variant="outline"
          size="sm"
          onClick={addRow}
          disabled={disabled}
        >
          <Plus aria-hidden="true" />
          {t('composer.headers.add')}
        </Button>
      </div>

      {value.length > 0 ? (
        <div className="space-y-2">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_2rem] gap-2 px-1">
            <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              {t('composer.headers.key')}
            </span>
            <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              {t('composer.headers.value')}
            </span>
            <span className="sr-only">{t('composer.headers.actions')}</span>
          </div>

          <ul className="space-y-2">
            {value.map((row, index) => {
              const keyId = `${id}-${index}-key`
              const valueId = `${id}-${index}-value`
              const errorId = `${id}-${index}-error`
              const error = errors[index]
              const message = [error?.key, error?.value].filter(Boolean).join(' ')
              const describedBy = [error ? errorId : null, `${id}-hint`]
                .filter(Boolean)
                .join(' ')

              return (
                <li
                  key={index}
                  className={cn(
                    'rounded-lg border p-2.5 transition-colors',
                    error ? 'border-destructive/60' : 'border-border',
                  )}
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] items-start gap-2">
                    <div>
                      <Label htmlFor={keyId} className="sr-only">
                        {t('composer.headers.key')}
                      </Label>
                      <Input
                        id={keyId}
                        value={row.key}
                        onChange={(event) =>
                          updateRow(index, { key: event.target.value })
                        }
                        disabled={disabled}
                        placeholder={t('composer.headers.keyPlaceholder')}
                        autoComplete="off"
                        spellCheck={false}
                        aria-invalid={error?.key ? true : undefined}
                        aria-describedby={describedBy}
                        className="h-8 font-mono text-xs"
                      />
                    </div>

                    <div>
                      <Label htmlFor={valueId} className="sr-only">
                        {t('composer.headers.value')}
                      </Label>
                      <Input
                        id={valueId}
                        value={row.value}
                        onChange={(event) =>
                          updateRow(index, { value: event.target.value })
                        }
                        disabled={disabled}
                        placeholder={t('composer.headers.valuePlaceholder')}
                        autoComplete="off"
                        aria-invalid={error?.value ? true : undefined}
                        aria-describedby={describedBy}
                        className="h-8"
                      />
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('composer.headers.remove', {
                        key: row.key.trim() || index + 1,
                      })}
                      onClick={() => removeRow(index)}
                      disabled={disabled}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>

                  {message ? (
                    <p
                      id={errorId}
                      role="alert"
                      className="mt-1.5 text-xs text-destructive"
                    >
                      {message}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">
          {t('composer.headers.empty')}
        </p>
      )}

      <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted-foreground">
        {t('composer.headers.hint', { keys: RESTRICTED_HEADER_KEYS.join(', ') })}
      </p>
    </div>
  )
}
