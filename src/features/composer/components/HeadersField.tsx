import { useEffect, useRef } from 'react'
import { Plus, Trash2 } from 'lucide-react'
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
  const addButtonRef = useRef<HTMLButtonElement>(null)
  const focusIndex = useRef<number | null>(null)
  const errors = validateHeaderRows(value)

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
          Filas clave/valor extra para el fixture. Las filas vacías se ignoran.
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
          Añadir header
        </Button>
      </div>

      {value.length > 0 ? (
        <div className="space-y-2">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_2rem] gap-2 px-1">
            <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              Clave
            </span>
            <span className="font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
              Valor
            </span>
            <span className="sr-only">Acciones</span>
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
                        Clave
                      </Label>
                      <Input
                        id={keyId}
                        value={row.key}
                        onChange={(event) =>
                          updateRow(index, { key: event.target.value })
                        }
                        disabled={disabled}
                        placeholder="X-Env"
                        autoComplete="off"
                        spellCheck={false}
                        aria-invalid={error?.key ? true : undefined}
                        aria-describedby={describedBy}
                        className="h-8 font-mono text-xs"
                      />
                    </div>

                    <div>
                      <Label htmlFor={valueId} className="sr-only">
                        Valor
                      </Label>
                      <Input
                        id={valueId}
                        value={row.value}
                        onChange={(event) =>
                          updateRow(index, { value: event.target.value })
                        }
                        disabled={disabled}
                        placeholder="smoke"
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
                      aria-label={`Quitar header ${row.key.trim() || index + 1}`}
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
          Sin headers personalizados.
        </p>
      )}

      <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted-foreground">
        Mailpit reserva {RESTRICTED_HEADER_KEYS.join(', ')}. Esos datos se editan
        en su sección o los genera Mailpit al crear el mensaje.
      </p>
    </div>
  )
}
