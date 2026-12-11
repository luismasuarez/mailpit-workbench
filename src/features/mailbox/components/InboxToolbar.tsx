import type { RefObject } from 'react'
import { Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export interface InboxToolbarProps {
  scopeName: string
  query: string
  onQueryChange: (value: string) => void
  searchRef: RefObject<HTMLInputElement | null>
}

export function InboxToolbar({
  scopeName,
  query,
  onQueryChange,
  searchRef,
}: InboxToolbarProps) {
  return (
    <div className="relative mb-3 shrink-0">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={searchRef}
        type="search"
        value={query}
        placeholder={`Buscar en ${scopeName}…`}
        aria-label={`Buscar en ${scopeName}`}
        title="Acepta la sintaxis de Mailpit: from:, to:, subject:, tag:, has:attachment…"
        className="h-9 pr-9 pl-9 focus-visible:ring-inset"
        onChange={(event) => onQueryChange(event.target.value)}
      />
      {query ? (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          className="absolute top-1/2 right-1.5 -translate-y-1/2"
          aria-label="Limpiar búsqueda"
          onClick={() => onQueryChange('')}
        >
          <X />
        </Button>
      ) : null}
    </div>
  )
}
