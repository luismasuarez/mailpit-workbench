import type { MailpitHtmlCheck, MailpitLink } from '@/api/types'
import type { Locale } from '@/lib/i18n/locale'
import type { Translate } from '@/lib/i18n/translate'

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
}

// Only the webmail variants are localized: the rest are product names.
const PLATFORM_LOCALIZED_LABELS: Record<string, Record<Locale, string>> = {
  'desktop-webmail': {
    es: 'Webmail de escritorio',
    en: 'Desktop webmail',
  },
  'mobile-webmail': {
    es: 'Webmail móvil',
    en: 'Mobile webmail',
  },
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
  locale: Locale = 'es',
): PlatformOption[] {
  const keys = Object.keys(platforms)
  const ordered = PLATFORM_ORDER.filter((key) => keys.includes(key))
  const extras = keys.filter(
    (key) => !PLATFORM_ORDER.includes(key as (typeof PLATFORM_ORDER)[number]),
  )
  return [...ordered, ...extras.sort()].map((key) => ({
    key,
    label:
      PLATFORM_LOCALIZED_LABELS[key]?.[locale] ?? PLATFORM_LABELS[key] ?? key,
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

const percentFormatters = new Map<Locale, Intl.NumberFormat>()

function percentFormatter(locale: Locale): Intl.NumberFormat {
  let formatter = percentFormatters.get(locale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    })
    percentFormatters.set(locale, formatter)
  }
  return formatter
}

export function formatPercent(value: number, locale: Locale = 'es'): string {
  const formatted = percentFormatter(locale).format(
    Number.isFinite(value) ? value : 0,
  )
  return locale === 'es' ? `${formatted} %` : `${formatted}%`
}

const scoreFormatters = new Map<Locale, Intl.NumberFormat>()
const contributionFormatters = new Map<Locale, Intl.NumberFormat>()

function scoreFormatter(locale: Locale): Intl.NumberFormat {
  let formatter = scoreFormatters.get(locale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    })
    scoreFormatters.set(locale, formatter)
  }
  return formatter
}

function contributionFormatter(locale: Locale): Intl.NumberFormat {
  let formatter = contributionFormatters.get(locale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
      signDisplay: 'exceptZero',
    })
    contributionFormatters.set(locale, formatter)
  }
  return formatter
}

export function formatSpamValue(value: number, locale: Locale = 'es'): string {
  return scoreFormatter(locale).format(Number.isFinite(value) ? value : 0)
}

export function formatSpamScore(value: number, locale: Locale = 'es'): string {
  return contributionFormatter(locale).format(
    Number.isFinite(value) ? value : 0,
  )
}

export type LinkVerdictKind = 'pass' | 'info' | 'fail' | 'warning'

export interface LinkVerdict {
  kind: LinkVerdictKind
  label: 'PASS' | 'INFO' | 'FAIL' | 'WARNING'
  reason: string
}

const TIMEOUT_PATTERN = /timeout|timed out|deadline exceeded/i

/** Maps Mailpit link results to PASS / INFO / FAIL / WARNING (D16). */
export function linkVerdict(link: MailpitLink, t?: Translate): LinkVerdict {
  if (link.StatusCode >= 200 && link.StatusCode < 300) {
    return {
      kind: 'pass',
      label: 'PASS',
      reason: link.Status || (t ? t('checks.links.reason.pass') : 'Correcto'),
    }
  }
  if (link.StatusCode >= 300 && link.StatusCode < 400) {
    return {
      kind: 'info',
      label: 'INFO',
      reason: link.Status || (t ? t('checks.links.reason.redirect') : 'Redirección'),
    }
  }
  if (link.StatusCode >= 400) {
    return {
      kind: 'fail',
      label: 'FAIL',
      reason: link.Status || (t ? t('checks.links.reason.httpError') : 'Error HTTP'),
    }
  }
  if (TIMEOUT_PATTERN.test(link.Status)) {
    return {
      kind: 'warning',
      label: 'WARNING',
      reason:
        link.Status ||
        (t ? t('checks.links.reason.timeout') : 'Tiempo de espera agotado'),
    }
  }
  return {
    kind: 'warning',
    label: 'WARNING',
    reason: link.Status || (t ? t('checks.links.reason.noResponse') : 'Sin respuesta'),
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
