import type { Locale } from './i18n/locale'

export const PROJECT_TAG_PREFIX = 'wb.project.'

/** Mailpit rejects a message with more than 100 tags. */
export const MAX_MESSAGE_TAGS = 100

/** Virtual filter: messages without any known `wb.project.*` tag. */
export const UNASSIGNED = '__unassigned__'

export function isProjectTag(tag: string): boolean {
  return tag.startsWith(PROJECT_TAG_PREFIX)
}

export function projectTag(tags: string[] | null | undefined): string | null {
  if (!tags || tags.length === 0) return null
  return tags.find(isProjectTag) ?? null
}

/** Human label for `wb.project.tienda-online` -> `Tienda Online`. */
export function tagLabel(tag: string): string {
  const base = isProjectTag(tag) ? tag.slice(PROJECT_TAG_PREFIX.length) : tag
  const words = base.replace(/[-_]+/g, ' ').trim()
  if (!words) return tag
  return words
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/** Stable color slot derived from the tag, so projects keep their dot color. */
export function tagColorIndex(tag: string): number {
  let hash = 0
  for (const char of tag) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return (hash % 8) + 1
}

export function tagColor(tag: string): string {
  return `var(--wb-project-${tagColorIndex(tag)})`
}

export function projectTagsFromCounts(
  counts: Record<string, number> | null | undefined,
  locale: Locale = 'es',
): string[] {
  if (!counts) return []
  return Object.keys(counts)
    .filter(isProjectTag)
    .sort((a, b) => tagLabel(a).localeCompare(tagLabel(b), locale))
}
