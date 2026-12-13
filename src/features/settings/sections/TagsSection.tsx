import { useMemo, useRef, useState } from 'react'
import {
  LockKeyhole,
  MoreHorizontal,
  Pencil,
  Search,
  Tag,
  Trash2,
} from 'lucide-react'
import { describeMailpitError } from '@/api/errors'
import { useI18n } from '@/app/i18n-context'
import { ErrorState } from '@/components/ErrorState'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useInfo } from '@/features/instance/queries'
import type { Locale } from '@/lib/i18n/locale'
import { isProjectTag, tagColor } from '@/lib/tags'
import { DeleteTagDialog } from '../components/DeleteTagDialog'
import { RenameTagDialog } from '../components/RenameTagDialog'
import { SettingsSection } from '../components/SettingsSection'

interface TagRow {
  tag: string
  count: number
  project: boolean
}

interface DialogTarget {
  tag: string
  count: number
  project: boolean
  returnFocus: HTMLElement | null
}

function sortTagRows(tags: Record<string, number>, locale: Locale): TagRow[] {
  return Object.entries(tags)
    .map(([tag, count]) => ({
      tag,
      count,
      project: isProjectTag(tag),
    }))
    .sort(
      (a, b) =>
        b.count - a.count || a.tag.localeCompare(b.tag, locale),
    )
}

function TagsSkeleton() {
  const { t } = useI18n()
  return (
    <div className="py-4" role="status" aria-label={t('tags.admin.skeleton')}>
      <Table aria-busy="true">
        <TableHeader>
          <TableRow>
            <TableHead>{t('tags.admin.column.tag')}</TableHead>
            <TableHead>{t('tags.admin.column.type')}</TableHead>
            <TableHead className="text-right">
              {t('tags.admin.column.messages')}
            </TableHead>
            <TableHead className="w-10">
              <span className="sr-only">{t('tags.admin.column.actions')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 5 }, (_, index) => (
            <TableRow key={index} className="h-10">
              <TableCell className="py-1">
                <Skeleton className="h-3 w-32" />
              </TableCell>
              <TableCell className="py-1">
                <Skeleton className="h-3 w-16" />
              </TableCell>
              <TableCell className="py-1">
                <Skeleton className="ml-auto h-3 w-8" />
              </TableCell>
              <TableCell className="py-1">
                <Skeleton className="ml-auto size-6" />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function ProjectType() {
  const { t } = useI18n()
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-label={t('tags.admin.projectAria')}
          className="inline-flex items-center gap-1 rounded-full border border-border px-1.5 py-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <LockKeyhole
            className="size-3 text-muted-foreground"
            aria-hidden="true"
          />
          {t('tags.admin.type.project')}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top">
        {t('tags.admin.projectTooltip')}
      </TooltipContent>
    </Tooltip>
  )
}

function TagActions({
  tag,
  project,
  onRename,
  onDelete,
}: {
  tag: string
  project: boolean
  onRename: (tag: string, returnFocus: HTMLElement | null) => void
  onDelete: (tag: string, returnFocus: HTMLElement | null) => void
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const { t } = useI18n()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={triggerRef}
          variant="ghost"
          size="icon-sm"
          aria-label={t('tags.admin.actionsFor', { tag })}
        >
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {!project ? (
          <>
            <DropdownMenuItem
              onSelect={() => onRename(tag, triggerRef.current)}
            >
              <Pencil />
              {t('tags.admin.actionRename')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem
          variant="destructive"
          onSelect={() => onDelete(tag, triggerRef.current)}
        >
          <Trash2 />
          {t('tags.admin.actionDelete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function TagsTable({
  rows,
  onRename,
  onDelete,
}: {
  rows: TagRow[]
  onRename: (tag: string, returnFocus: HTMLElement | null) => void
  onDelete: (tag: string, returnFocus: HTMLElement | null) => void
}) {
  const { locale, t } = useI18n()
  return (
    <Table>
      <TableCaption className="sr-only">
        {t('tags.admin.caption')}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>{t('tags.admin.column.tag')}</TableHead>
          <TableHead>{t('tags.admin.column.type')}</TableHead>
          <TableHead className="text-right">
            {t('tags.admin.column.messages')}
          </TableHead>
          <TableHead className="w-10">
            <span className="sr-only">{t('tags.admin.column.actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.tag} className="h-10">
            <TableCell className="max-w-[360px] py-1">
              <span className="flex items-center gap-2 font-mono text-xs">
                {row.project ? (
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: tagColor(row.tag) }}
                    aria-hidden="true"
                  />
                ) : null}
                <span className="truncate" title={row.tag}>
                  {row.tag}
                </span>
              </span>
            </TableCell>
            <TableCell className="py-1">
              {row.project ? (
                <ProjectType />
              ) : (
                <span className="text-xs text-muted-foreground">
                  {t('tags.admin.type.other')}
                </span>
              )}
            </TableCell>
            <TableCell className="py-1 text-right font-mono text-xs tabular-nums">
              {row.count.toLocaleString(locale)}
            </TableCell>
            <TableCell className="py-1 text-right">
              <TagActions
                tag={row.tag}
                project={row.project}
                onRename={onRename}
                onDelete={onDelete}
              />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function TagsSection() {
  const { locale, plural, t } = useI18n()
  const info = useInfo()
  const searchRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [renameTarget, setRenameTarget] = useState<DialogTarget | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DialogTarget | null>(null)

  const rows = useMemo(
    () => sortTagRows(info.data?.Tags ?? {}, locale),
    [info.data?.Tags, locale],
  )
  const normalizedQuery = query.trim().toLocaleLowerCase(locale)
  const visibleRows = normalizedQuery
    ? rows.filter((row) =>
        row.tag.toLocaleLowerCase(locale).includes(normalizedQuery),
      )
    : rows

  const openRename = (tag: string, returnFocus: HTMLElement | null) => {
    const row = rows.find((entry) => entry.tag === tag)
    if (!row || row.project) return
    setRenameTarget({ ...row, returnFocus })
  }

  const openDelete = (tag: string, returnFocus: HTMLElement | null) => {
    const row = rows.find((entry) => entry.tag === tag)
    if (!row) return
    setDeleteTarget({ ...row, returnFocus })
  }

  const clearSearch = () => {
    setQuery('')
    searchRef.current?.focus()
  }

  return (
    <SettingsSection
      title={t('settings.section.tags')}
      description={t('tags.admin.description')}
      provenance="mailpit-live"
    >
      {info.isPending ? <TagsSkeleton /> : null}

      {!info.isPending && info.isError && !info.data ? (
        <ErrorState
          className="min-h-[220px]"
          title={t('tags.admin.errorTitle')}
          message={describeMailpitError(info.error, undefined, t)}
          onRetry={() => void info.refetch()}
        />
      ) : null}

      {info.data ? (
        <div className="space-y-3 py-4">
          {info.isError ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--wb-warning)]">
              <span role="status">{t('tags.admin.stale')}</span>
              <Button
                variant="link"
                size="xs"
                className="h-auto p-0 text-current"
                onClick={() => void info.refetch()}
              >
                {t('common.retry')}
              </Button>
            </div>
          ) : null}

          {rows.length === 0 ? (
            <Empty className="border-0 py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Tag />
                </EmptyMedia>
                <EmptyTitle>{t('tags.admin.emptyTitle')}</EmptyTitle>
                <EmptyDescription>
                  {t('tags.admin.emptyDescription')}
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Label htmlFor="settings-tags-search" className="sr-only">
                    {t('tags.admin.searchLabel')}
                  </Label>
                  <div className="relative w-full sm:w-64">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id="settings-tags-search"
                      ref={searchRef}
                      type="search"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={t('tags.admin.searchPlaceholder')}
                      autoComplete="off"
                      aria-describedby="settings-tags-count"
                      className="pl-8"
                    />
                  </div>
                </div>
                <p
                  id="settings-tags-count"
                  aria-live="polite"
                  className="font-mono text-[10px] text-muted-foreground"
                >
                  {visibleRows.length === rows.length
                    ? plural('tags.count', rows.length)
                    : t('tags.admin.countFiltered', {
                        visible: visibleRows.length,
                        total: plural('tags.count', rows.length),
                      })}
                </p>
              </div>

              {visibleRows.length === 0 ? (
                <Empty className="border-0 py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Search />
                    </EmptyMedia>
                    <EmptyTitle>{t('tags.admin.noMatchesTitle')}</EmptyTitle>
                    <EmptyDescription>
                      {t('tags.admin.noMatchesDescription')}
                    </EmptyDescription>
                  </EmptyHeader>
                  <EmptyContent>
                    <Button variant="outline" size="sm" onClick={clearSearch}>
                      {t('tags.admin.clearSearch')}
                    </Button>
                  </EmptyContent>
                </Empty>
              ) : (
                <TagsTable
                  rows={visibleRows}
                  onRename={openRename}
                  onDelete={openDelete}
                />
              )}
            </>
          )}
        </div>
      ) : null}

      {renameTarget ? (
        <RenameTagDialog
          tag={renameTarget.tag}
          count={renameTarget.count}
          existingTags={rows.map((row) => row.tag)}
          returnFocus={renameTarget.returnFocus}
          fallbackFocus={searchRef}
          onClose={() => setRenameTarget(null)}
        />
      ) : null}

      {deleteTarget ? (
        <DeleteTagDialog
          tag={deleteTarget.tag}
          count={deleteTarget.count}
          project={deleteTarget.project}
          returnFocus={deleteTarget.returnFocus}
          fallbackFocus={searchRef}
          onClose={() => setDeleteTarget(null)}
        />
      ) : null}
    </SettingsSection>
  )
}
