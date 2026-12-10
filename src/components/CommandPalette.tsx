import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from './ds/Icon'
import { navItems, type ViewName } from '../app/navigation'
import './command-palette.css'

export interface CommandPaletteProps {
  current: ViewName
  onClose: () => void
  onSelect: (view: ViewName) => void
}

export function CommandPalette({ current, onClose, onSelect }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const results = useMemo(() => {
    const term = query.trim().toLowerCase()
    return navItems.filter((item) => {
      if (!item.ready) return false
      if (item.view === current) return false
      if (!term) return true
      return item.label.toLowerCase().includes(term) || item.view.includes(term)
    })
  }, [query, current])

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIndex((value) => Math.min(value + 1, results.length - 1))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIndex((value) => Math.max(value - 1, 0))
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const target = results[index]
      if (target) onSelect(target.view)
    }
  }

  return (
    <div className="wb-palette__scrim" role="presentation" onClick={onClose}>
      <div
        className="wb-palette wb-glass"
        role="dialog"
        aria-modal="true"
        aria-label="Buscar o ejecutar"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="wb-palette__search">
          <Icon name="search" size={16} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setIndex(0)
            }}
            onKeyDown={onKeyDown}
            placeholder="Ir a una sección…"
            aria-label="Buscar sección"
          />
          <kbd>esc</kbd>
        </div>
        <ul className="wb-palette__list" role="listbox" aria-label="Secciones">
          {results.length === 0 ? (
            <li className="wb-palette__empty">Sin resultados para “{query}”.</li>
          ) : (
            results.map((item, position) => (
              <li key={item.view}>
                <button
                  type="button"
                  className="wb-palette__item"
                  data-active={position === index ? 'true' : undefined}
                  role="option"
                  aria-selected={position === index}
                  onMouseEnter={() => setIndex(position)}
                  onClick={() => onSelect(item.view)}
                >
                  <Icon name={item.icon} size={15} />
                  <span>{item.label}</span>
                  {item.ready ? (
                    <span className="wb-palette__hint">Disponible</span>
                  ) : (
                    <span className="wb-palette__hint" data-soon="true">
                      No disponible
                    </span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  )
}
