import type { MailpitHtmlCheck, MailpitLink } from '@/api/types'

export const PLATFORM_ORDER = [
  'windows',
  'windows-mail',
  'outlook-com',
  'macos',
  'ios',
  'android',
  'desktop-webmail',
  'mobile-webmail',
] as const

const PLATFORM_LABELS: Record<string, string> = {
  windows: 'Windows',
  'windows-mail': 'Windows Mail',
  'outlook-com': 'Outlook.com',
  macos: 'macOS',
  ios: 'iOS',
  android: 'Android',
  'desktop-webmail': 'Webmail de escritorio',
  'mobile-webmail': 'Webmail móvil',
}

export interface PlatformOption {
  key: string
  label: string
}

/**
 * Returns the platforms published by Mailpit in a stable, human order. Keys
 * outside the known set are kept after the canonical ones instead of hidden.
 */
export function platformOptions(
  platforms: Record<string, string[]>,
): PlatformOption[] {
  const keys = Object.keys(platforms)
  const ordered = PLATFORM_ORDER.filter((key) => keys.includes(key))
  const extras = keys.filter(
    (key) => !PLATFORM_ORDER.includes(key as (typeof PLATFORM_ORDER)[number]),
  )
  return [...ordered, ...extras.sort()].map((key) => ({
    key,
    label: PLATFORM_LABELS[key] ?? key,
  }))
}

export interface HtmlScoreBreakdown {
  supported: number
  partial: number
  unsupported: number
  results: number
  computed: boolean
}

/**
 * Mailpit returns the authoritative total when every platform is active. With
 * a subset, percentages are derived from the warning results that belong to
 * the active platforms, weighted by each warning's `Found` count.
 */
export function computeHtmlScore(
  check: MailpitHtmlCheck,
  activePlatforms: ReadonlySet<string>,
): HtmlScoreBreakdown {
  const keys = Object.keys(check.Platforms)
  const allActive =
    keys.length === 0 || keys.every((key) => activePlatforms.has(key))

  if (allActive) {
    return {
      supported: check.Total.Supported,
      partial: check.Total.Partial,
      unsupported: check.Total.Unsupported,
      results: keys.length,
      computed: false,
    }
  }

  let weight = 0
  let supported = 0
  let partial = 0
  let unsupported = 0
  let results = 0

  for (const warning of check.Warnings) {
    const matches = warning.Results.filter((result) =>
      activePlatforms.has(result.Platform),
    )
    if (matches.length === 0) continue

    results += matches.length
    const found = warning.Score.Found > 0 ? warning.Score.Found : 1
    weight += found

    for (const result of matches) {
      const support = result.Support.toLowerCase()
      if (support === 'yes') supported += found / matches.length
      else if (support === 'partial') partial += found / matches.length
      else if (support === 'no') unsupported += found / matches.length
    }
  }

  const percent = (value: number) => (weight > 0 ? (value / weight) * 100 : 0)

  return {
    supported: percent(supported),
    partial: percent(partial),
    unsupported: percent(unsupported),
    results,
    computed: true,
  }
}

const percentFormatter = new Intl.NumberFormat('es', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
})

export function formatPercent(value: number): string {
  return `${percentFormatter.format(Number.isFinite(value) ? value : 0)} %`
}

const scoreFormatter = new Intl.NumberFormat('es', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
})

const contributionFormatter = new Intl.NumberFormat('es', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
  signDisplay: 'exceptZero',
})

export function formatSpamValue(value: number): string {
  return scoreFormatter.format(Number.isFinite(value) ? value : 0)
}

export function formatSpamScore(value: number): string {
  return contributionFormatter.format(Number.isFinite(value) ? value : 0)
}

export type LinkVerdictKind = 'pass' | 'info' | 'fail' | 'warning'

export interface LinkVerdict {
  kind: LinkVerdictKind
  label: 'PASS' | 'INFO' | 'FAIL' | 'WARNING'
  reason: string
}

const TIMEOUT_PATTERN = /timeout|timed out|deadline exceeded/i

/** Maps Mailpit link results to PASS / INFO / FAIL / WARNING (D16). */
export function linkVerdict(link: MailpitLink): LinkVerdict {
  if (link.StatusCode >= 200 && link.StatusCode < 300) {
    return { kind: 'pass', label: 'PASS', reason: link.Status || 'Correcto' }
  }
  if (link.StatusCode >= 300 && link.StatusCode < 400) {
    return { kind: 'info', label: 'INFO', reason: link.Status || 'Redirección' }
  }
  if (link.StatusCode >= 400) {
    return { kind: 'fail', label: 'FAIL', reason: link.Status || 'Error HTTP' }
  }
  if (TIMEOUT_PATTERN.test(link.Status)) {
    return {
      kind: 'warning',
      label: 'WARNING',
      reason: link.Status || 'Tiempo de espera agotado',
    }
  }
  return {
    kind: 'warning',
    label: 'WARNING',
    reason: link.Status || 'Sin respuesta',
  }
}

export interface SpamScale {
  max: number
  scorePercent: number
  thresholdPercent: number
}

/** Scale for the threshold bar: 0 … max(threshold × 2, score). */
export function spamScale(score: number, threshold: number): SpamScale {
  const safeThreshold = Math.max(0, threshold)
  const max = Math.max(safeThreshold * 2, score, 1)
  const clamp = (value: number) => Math.min(100, Math.max(0, value))
  return {
    max,
    scorePercent: clamp((Math.max(0, score) / max) * 100),
    thresholdPercent: clamp((safeThreshold / max) * 100),
  }
}

/** Rules are ordered by absolute contribution, highest first. */
export function sortRulesByContribution<T extends { Score: number }>(
  rules: readonly T[],
): T[] {
  return [...rules].sort((a, b) => Math.abs(b.Score) - Math.abs(a.Score))
}
