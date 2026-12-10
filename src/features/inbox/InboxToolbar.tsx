import type { RefObject } from 'react'
import { Icon } from '../../components/ds/Icon'

export interface InboxToolbarProps {
  projectName: string
  query: string
  onQueryChange: (value: string) => void
  searchRef: RefObject<HTMLInputElement | null>
}

export function InboxToolbar({
  projectName,
  query,
  onQueryChange,
  searchRef,
}: InboxToolbarProps) {
  return (
    <div className="wb-inbox-toolbar">
      <label className="wb-search">
        <Icon name="search" size={16} />
        <input
          ref={searchRef}
          type="search"
          value={query}
          placeholder={`Buscar en ${projectName}…`}
          aria-label={`Buscar en ${projectName}`}
          onChange={(event) => onQueryChange(event.target.value)}
        />
        {query ? (
          <button
            type="button"
            className="wb-search__clear"
            aria-label="Limpiar búsqueda"
            onClick={() => onQueryChange('')}
          >
            <Icon name="x" size={12} />
          </button>
        ) : null}
      </label>
    </div>
  )
}
