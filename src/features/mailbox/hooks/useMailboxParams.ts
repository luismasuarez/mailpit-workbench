import { useCallback, useEffect } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { usePreferences } from '@/app/preferences-context'
import {
  PAGE_SIZE_DEFAULT as DEFAULT_PAGE_SIZE,
  PAGE_SIZE_OPTIONS,
  type PageSize,
} from '@/lib/prefs'

export const PAGE_SIZES = PAGE_SIZE_OPTIONS
export const PAGE_SIZE_DEFAULT = DEFAULT_PAGE_SIZE

export interface MailboxParamPatch {
  tag?: string | null
  q?: string | null
  page?: number | null
  pageSize?: number | null
  id?: string | null
}

function setOrDelete(params: URLSearchParams, key: string, value: string | null | undefined) {
  if (value) params.set(key, value)
  else params.delete(key)
}

/** Applies a mailbox patch and omits defaults (`page=1`, the preferred pageSize, empty values). */
export function applyMailboxPatch(
  current: URLSearchParams,
  patch: MailboxParamPatch,
  defaultPageSize: PageSize = PAGE_SIZE_DEFAULT,
): URLSearchParams {
  const next = new URLSearchParams(current)

  if ('tag' in patch) setOrDelete(next, 'tag', patch.tag)
  if ('q' in patch) setOrDelete(next, 'q', patch.q)
  if ('id' in patch) setOrDelete(next, 'id', patch.id)

  if ('page' in patch) {
    if (patch.page && patch.page > 1) next.set('page', String(patch.page))
    else next.delete('page')
  }

  if ('pageSize' in patch) {
    if (patch.pageSize && patch.pageSize !== defaultPageSize) {
      next.set('pageSize', String(patch.pageSize))
    } else {
      next.delete('pageSize')
    }
  }

  return next
}

export function readPageSize(
  params: URLSearchParams,
  defaultPageSize: PageSize = PAGE_SIZE_DEFAULT,
): PageSize {
  const value = Number(params.get('pageSize'))
  return PAGE_SIZE_OPTIONS.includes(value as PageSize)
    ? (value as PageSize)
    : defaultPageSize
}

/** URL pages are 1-based; the hook works with a 0-based index. */
export function readPageIndex(params: URLSearchParams): number {
  const value = Number(params.get('page'))
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) - 1 : 0
}

/** Removes empty values and explicit defaults from an externally supplied URL. */
export function canonicalizeMailboxParams(
  current: URLSearchParams,
  defaultPageSize: PageSize = PAGE_SIZE_DEFAULT,
): URLSearchParams | null {
  const next = new URLSearchParams(current)
  let changed = false

  const page = next.get('page')
  if (page !== null) {
    const value = Number(page)
    if (!Number.isInteger(value) || value <= 1) {
      next.delete('page')
      changed = true
    }
  }

  const pageSize = next.get('pageSize')
  if (pageSize !== null) {
    const value = Number(pageSize)
    if (
      value === defaultPageSize ||
      !PAGE_SIZE_OPTIONS.includes(value as PageSize)
    ) {
      next.delete('pageSize')
      changed = true
    }
  }

  for (const key of ['q', 'tag', 'id']) {
    if (next.get(key) === '') {
      next.delete(key)
      changed = true
    }
  }

  return changed ? next : null
}

export function useMailboxParams() {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { preferences } = usePreferences()
  const defaultPageSize = preferences.pageSize

  useEffect(() => {
    const canonical = canonicalizeMailboxParams(params, defaultPageSize)
    if (canonical) setParams(canonical, { replace: true })
  }, [params, setParams, defaultPageSize])

  const update = useCallback(
    (patch: MailboxParamPatch, replace = true) => {
      setParams((current) => applyMailboxPatch(current, patch, defaultPageSize), {
        replace,
      })
    },
    [setParams, defaultPageSize],
  )

  const setQuery = useCallback(
    (value: string) => {
      update({ q: value.trim() ? value : null, page: 1, id: null })
    },
    [update],
  )

  const setPage = useCallback((pageIndex: number) => update({ page: pageIndex + 1 }), [update])

  const setPageSize = useCallback(
    (pageSize: number) => update({ pageSize, page: 1 }),
    [update],
  )

  const select = useCallback((id: string) => update({ id }, false), [update])

  const clearSelection = useCallback(() => update({ id: null }), [update])

  const closeMessage = useCallback(() => {
    const historyIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (historyIndex > 0) navigate(-1)
    else update({ id: null })
  }, [navigate, update])

  const selectTag = useCallback(
    (tag: string | null) => {
      const next = applyMailboxPatch(
        new URLSearchParams(location.search),
        {
          tag,
          page: 1,
          id: null,
        },
        defaultPageSize,
      )
      const search = next.toString()

      if (location.pathname === '/') {
        setParams(next, { replace: true })
      } else {
        navigate({ pathname: '/', search: search ? `?${search}` : '' })
      }
    },
    [location.pathname, location.search, navigate, setParams, defaultPageSize],
  )

  return {
    params,
    page: readPageIndex(params),
    pageSize: readPageSize(params, defaultPageSize),
    query: params.get('q') ?? '',
    selectedId: params.get('id'),
    tag: params.get('tag'),
    setQuery,
    setPage,
    setPageSize,
    select,
    clearSelection,
    closeMessage,
    selectTag,
  }
}
