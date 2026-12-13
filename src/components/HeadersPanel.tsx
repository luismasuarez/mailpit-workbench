import { useMemo, useState } from 'react'
import { Check, Copy, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { MailpitHeaders } from '@/api/types'
import { useI18n } from '@/app/i18n-context'

const priority = [
  'From',
  'To',
  'Cc',
  'Bcc',
  'Reply-To',
  'Subject',
  'Date',
  'Message-ID',
  'Return-Path',
  'List-Unsubscribe',
  'List-Unsubscribe-Post',
]

export interface HeadersPanelProps {
  headers: MailpitHeaders | null
}

export function HeadersPanel({ headers }: HeadersPanelProps) {
  const { t } = useI18n()
  const [filter, setFilter] = useState('')
  const [copied, setCopied] = useState<string | null>(null)

  const rows = useMemo(() => {
    if (!headers) return []
    const entries = Object.entries(headers).map(([name, values]) => ({
      name,
      value: values.join(', '),
    }))
    const rank = (name: string) => {
      const index = priority.findIndex((item) => item.toLowerCase() === name.toLowerCase())
      return index === -1 ? priority.length : index
    }
    return entries
      .filter(({ name, value }) => {
        const term = filter.trim().toLowerCase()
        return !term || name.toLowerCase().includes(term) || value.toLowerCase().includes(term)
      })
      .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
  }, [headers, filter])

  const copy = async (name: string, value: string) => {
    await navigator.clipboard.writeText(`${name}: ${value}`)
    setCopied(name)
    window.setTimeout(() => setCopied(null), 1500)
  }

  if (!headers) {
    return <p className="p-4 text-sm text-muted-foreground">{t('message.headers.loading')}</p>
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative shrink-0 border-b border-border p-3">
        <Search className="pointer-events-none absolute top-1/2 left-6 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder={t('message.headers.filterPlaceholder')}
          className="h-8 pl-8"
          aria-label={t('message.headers.filterLabel')}
        />
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <table className="w-full table-fixed text-sm">
          <TableHeader>
            <TableRow>
              <TableHead className="sticky top-0 z-10 w-44 bg-card font-mono text-[10px] tracking-[0.12em] uppercase shadow-[inset_0_-1px_0_var(--wb-border)]">
                Header
              </TableHead>
              <TableHead className="sticky top-0 z-10 bg-card font-mono text-[10px] tracking-[0.12em] uppercase shadow-[inset_0_-1px_0_var(--wb-border)]">
                {t('message.headers.valueColumn')}
              </TableHead>
              <TableHead className="sticky top-0 z-10 w-10 bg-card shadow-[inset_0_-1px_0_var(--wb-border)]" />
            </TableRow>
          </TableHeader>
          <TableBody key={filter} className="animate-in fade-in-0 duration-100">
            {rows.map(({ name, value }) => (
              <TableRow key={name} className="h-10">
                <TableCell className="align-top font-mono text-[11px] whitespace-nowrap text-muted-foreground">
                  {name}
                </TableCell>
                <TableCell className="align-top p-0">
                  <div className="p-2 font-mono text-[11px] break-all whitespace-normal">{value}</div>
                </TableCell>
                <TableCell className="align-top">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={t('message.headers.copy', { name })}
                    data-copied={copied === name ? 'true' : undefined}
                    onClick={() => void copy(name, value)}
                  >
                    {copied === name ? <Check className="wb-icon-swap" /> : <Copy />}
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </table>
        {rows.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{t('message.headers.empty')}</p>
        ) : null}
      </ScrollArea>
    </div>
  )
}
