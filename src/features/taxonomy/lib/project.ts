import { isProjectTag, PROJECT_TAG_PREFIX } from '@/lib/tags'

export const PROJECT_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]*$/

export const PROJECT_SLUG_ERROR =
  'Usa minúsculas, números y guiones; debe empezar por una letra o un número.'

export function isValidProjectSlug(slug: string): boolean {
  return PROJECT_SLUG_PATTERN.test(slug)
}

export function projectTagFromSlug(slug: string): string {
  return `${PROJECT_TAG_PREFIX}${slug.trim()}`
}

export function projectSlugFromTag(tag: string | null): string {
  if (!tag || !isProjectTag(tag)) return ''
  return tag.slice(PROJECT_TAG_PREFIX.length)
}

/**
 * Builds the complete tag list for Mailpit's replacement `PUT`: every previous
 * project tag is removed and the target becomes the only one. Non-project tags
 * keep their order.
 */
export function applyProjectTag(tags: string[], project: string | null): string[] {
  const others = tags.filter((tag) => !isProjectTag(tag))
  return project ? [project, ...others] : others
}
