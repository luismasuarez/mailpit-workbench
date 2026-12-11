import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useInfo } from '@/features/instance/queries'
import { UNASSIGNED } from '@/lib/tags'

/**
 * Resolves the tag from the URL and drops it once `/info` confirms it no
 * longer exists. While `/info` is pending (or failed) the URL tag is trusted so
 * a cold deep link is not lost.
 */
export function useActiveTag() {
  const [params, setParams] = useSearchParams()
  const info = useInfo()
  const rawTag = params.get('tag')
  const pending = info.isPending
  const known =
    rawTag === UNASSIGNED ||
    (rawTag !== null &&
      info.data !== undefined &&
      Object.prototype.hasOwnProperty.call(info.data.Tags, rawTag))

  const tag = rawTag && (pending || info.isError || known) ? rawTag : null

  useEffect(() => {
    if (rawTag === null) return

    if (rawTag === '') {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          next.delete('tag')
          return next
        },
        { replace: true },
      )
      return
    }

    if (pending || info.isError || known) return

    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.delete('tag')
        next.delete('page')
        return next
      },
      { replace: true },
    )
  }, [rawTag, pending, info.isError, known, setParams])

  return { tag, tags: info.data?.Tags ?? {}, info }
}
