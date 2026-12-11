import { useCallback, useEffect } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

export const PAGE_SIZES = [50, 100, 200] as const
export const PAGE_SIZE_DEFAULT = 50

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

/** Applies a mailbox patch and omits defaults (`page=1`, `pageSize=50`, empty values). */
export function applyMailboxPatch(
  current: URLSearchParams,
  patch: MailboxParamPatch,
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
    if (patch.pageSize && patch.pageSize !== PAGE_SIZE_DEFAULT) {
      next.set('pageSize', String(patch.pageSize))
    } else {
      next.delete('pageSize')
    }
  }

  return next
}

export function readPageSize(params: URLSearchParams): number {
  const value = Number(params.get('pageSize'))
  return (PAGE_SIZES as readonly number[]).includes(value) ? value : PAGE_SIZE_DEFAULT
}

/** URL pages are 1-based; the hook works with a 0-based index. */
export function readPageIndex(params: URLSearchParams): number {
  const value = Number(params.get('page'))
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) - 1 : 0
}

/** Removes empty values and explicit defaults from an externally supplied URL. */
export function canonicalizeMailboxParams(current: URLSearchParams): URLSearchParams | null {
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
    if (value === PAGE_SIZE_DEFAULT || !(PAGE_SIZES as readonly number[]).includes(value)) {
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

  useEffect(() => {
    const canonical = canonicalizeMailboxParams(params)
    if (canonical) setParams(canonical, { replace: true })
  }, [params, setParams])

  const update = useCallback(
    (patch: MailboxParamPatch, replace = true) => {
      setParams((current) => applyMailboxPatch(current, patch), { replace })
    },
    [setParams],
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
      const next = applyMailboxPatch(new URLSearchParams(location.search), {
        tag,
        page: 1,
        id: null,
      })
      const search = next.toString()

      if (location.pathname === '/') {
        setParams(next, { replace: true })
      } else {
        navigate({ pathname: '/', search: search ? `?${search}` : '' })
      }
    },
    [location.pathname, location.search, navigate, setParams],
  )

  return {
    params,
    page: readPageIndex(params),
    pageSize: readPageSize(params),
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
