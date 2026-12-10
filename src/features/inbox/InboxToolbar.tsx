import type { RefObject } from 'react'
import { Icon } from '../../components/ds/Icon'
import type { InboxFilter, InboxSort } from './useInbox'

export interface InboxToolbarProps {
  projectName: string
  query: string
  onQueryChange: (value: string) => void
  filter: InboxFilter
  onFilterChange: (filter: InboxFilter) => void
  sort: InboxSort
  onSortChange: (sort: InboxSort) => void
  hasFilters: boolean
  onClear: () => void
  onRefresh: () => void
  loading: boolean
  searchRef: RefObject<HTMLInputElement | null>
}

const filters: Array<{ id: InboxFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'unread', label: 'No leídos' },
  { id: 'attachments', label: 'Con adjuntos' },
]

function filterLabel(filter: InboxFilter): string {
  return filters.find((item) => item.id === filter)?.label ?? 'Todos'
}

export function InboxToolbar({
  projectName,
  query,
  onQueryChange,
  filter,
  onFilterChange,
  sort,
  onSortChange,
  hasFilters,
  onClear,
  onRefresh,
  loading,
  searchRef,
}: InboxToolbarProps) {
  const activeFilterCount = (filter === 'all' ? 0 : 1) + (query.trim() ? 1 : 0)

  return (
    <div className="wb-inbox-toolbar">
      <div className="wb-inbox-toolbar__row">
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

        <div className="wb-inbox-toolbar__filters" role="group" aria-label="Filtros rápidos">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              className="wb-filter-chip"
              data-active={filter === item.id ? 'true' : undefined}
              aria-pressed={filter === item.id}
              onClick={() => onFilterChange(item.id)}
            >
              {item.label}
            </button>
          ))}

          <span className="wb-filter-summary" title="Filtros activos">
            <Icon name="sliders" size={14} />
            <span>Filtros</span>
            <span className="wb-filter-summary__count">{activeFilterCount}</span>
          </span>
        </div>

        <div className="wb-inbox-toolbar__end">
          <label className="wb-sort">
            <span className="visually-hidden">Ordenar mensajes</span>
            <span className="wb-sort__label">Orden:</span>
            <select
              value={sort}
              aria-label="Ordenar mensajes"
              onChange={(event) => onSortChange(event.target.value as InboxSort)}
            >
              <option value="recent">Recientes</option>
              <option value="oldest">Antiguos</option>
            </select>
            <Icon name="chevron-down" size={14} />
          </label>

          <button
            type="button"
            className="wb-icon-btn"
            aria-label="Actualizar bandeja"
            title="Actualizar bandeja"
            disabled={loading}
            onClick={onRefresh}
          >
            <Icon name="refresh" size={16} />
          </button>
        </div>
      </div>

      {hasFilters ? (
        <div className="wb-inbox-toolbar__active" aria-label="Filtros activos">
          <span className="wb-active-chip">
            Proyecto: {projectName}
          </span>

          {filter !== 'all' ? (
            <span className="wb-active-chip">
              {filterLabel(filter)}
              <button
                type="button"
                aria-label={`Quitar filtro ${filterLabel(filter)}`}
                onClick={() => onFilterChange('all')}
              >
                <Icon name="x" size={12} />
              </button>
            </span>
          ) : null}

          {query.trim() ? (
            <span className="wb-active-chip">
              Búsqueda: “{query.trim()}”
              <button
                type="button"
                aria-label="Quitar filtro de búsqueda"
                onClick={() => onQueryChange('')}
              >
                <Icon name="x" size={12} />
              </button>
            </span>
          ) : null}

          <button type="button" className="wb-active-chip__clear" onClick={onClear}>
            Limpiar
          </button>
        </div>
      ) : null}
    </div>
  )
}
