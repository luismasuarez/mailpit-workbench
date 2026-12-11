export type UnsubscribeLinkKind = 'mailto' | 'https' | 'http' | 'other'

export function unsubscribeLinkKind(link: string): UnsubscribeLinkKind {
  const value = link.trim()
  if (/^mailto:/i.test(value)) {
    const recipient = value.slice('mailto:'.length).split('?')[0]?.trim() ?? ''
    return recipient ? 'mailto' : 'other'
  }

  try {
    const url = new URL(value)
    if (url.protocol === 'https:') return 'https'
    if (url.protocol === 'http:') return 'http'
  } catch {
    // Not an absolute URL; List-Unsubscribe only accepts mailto and http(s).
  }

  return 'other'
}

export function isClickableUnsubscribeLink(link: string): boolean {
  return unsubscribeLinkKind(link) !== 'other'
}

/**
 * Mailpit already exposes parsed links, but older/partial payloads may only
 * carry the raw header. Keep both paths and deduplicate the result.
 */
export function resolveUnsubscribeLinks(links: string[], header: string): string[] {
  const source = links.length > 0 ? links : parseUnsubscribeHeader(header)
  const seen = new Set<string>()
  const result: string[] = []

  for (const raw of source) {
    const value = raw.trim()
    if (!value || seen.has(value)) continue
    seen.add(value)
    result.push(value)
  }

  return result
}

export function parseUnsubscribeHeader(header: string): string[] {
  const bracketed = [...header.matchAll(/<([^>]+)>/g)].map((match) => match[1])
  if (bracketed.length > 0) return bracketed
  return header.split(',').map((part) => part.trim()).filter(Boolean)
}
