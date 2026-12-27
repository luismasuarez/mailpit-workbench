import { isLocalePreference, type LocalePreference } from './i18n/locale'

export const PREFS_STORAGE_KEY = 'wb.prefs'
export const PREFS_VERSION = 1
export const LEGACY_THEME_KEY = 'wb.theme'

export const PAGE_SIZE_OPTIONS = [50, 100, 200] as const
export const PAGE_SIZE_DEFAULT = 50

export type ThemePreference = 'system' | 'light' | 'dark'
export type DensityPreference = 'compact' | 'comfortable'
export type ReducedMotionPreference = 'system' | 'reduce' | 'none'
export type PageSize = (typeof PAGE_SIZE_OPTIONS)[number]

export interface Preferences {
  locale: LocalePreference
  theme: ThemePreference
  density: DensityPreference
  reduceMotion: ReducedMotionPreference
  pageSize: PageSize
  timeZone: string
  markReadOnOpen: boolean
  browserNotifications: boolean
}

export function getBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export const DEFAULT_PREFERENCES: Preferences = {
  locale: 'system',
  theme: 'system',
  density: 'compact',
  reduceMotion: 'system',
  pageSize: PAGE_SIZE_DEFAULT,
  timeZone: getBrowserTimeZone(),
  markReadOnOpen: true,
  browserNotifications: false,
}

const FALLBACK_TIME_ZONES = [
  'UTC',
  'Europe/Madrid',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Mexico_City',
  'America/Bogota',
  'America/Lima',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/Sao_Paulo',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Singapore',
  'Asia/Kolkata',
  'Australia/Sydney',
  'Pacific/Auckland',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTheme(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark'
}

function isDensity(value: unknown): value is DensityPreference {
  return value === 'compact' || value === 'comfortable'
}

function isReducedMotion(value: unknown): value is ReducedMotionPreference {
  return value === 'system' || value === 'reduce' || value === 'none'
}

function isPageSize(value: unknown): value is PageSize {
  return PAGE_SIZE_OPTIONS.includes(value as PageSize)
}

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || value.trim().length === 0) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export function parsePreferences(
  raw: string | null,
  legacyTheme: string | null = null,
  defaults: Preferences = DEFAULT_PREFERENCES,
): Preferences {
  let parsed: unknown = null
  if (raw) {
    try {
      parsed = JSON.parse(raw)
    } catch {
      parsed = null
    }
  }

  const record = isRecord(parsed) ? parsed : null
  const theme = isTheme(record?.theme)
    ? record.theme
    : isTheme(legacyTheme)
      ? legacyTheme
      : defaults.theme

  return {
    locale: isLocalePreference(record?.locale) ? record.locale : defaults.locale,
    theme,
    density: isDensity(record?.density) ? record.density : defaults.density,
    reduceMotion: isReducedMotion(record?.reduceMotion)
      ? record.reduceMotion
      : defaults.reduceMotion,
    pageSize: isPageSize(record?.pageSize) ? record.pageSize : defaults.pageSize,
    timeZone: isValidTimeZone(record?.timeZone) ? record.timeZone : defaults.timeZone,
    markReadOnOpen:
      typeof record?.markReadOnOpen === 'boolean'
        ? record.markReadOnOpen
        : defaults.markReadOnOpen,
    browserNotifications:
      typeof record?.browserNotifications === 'boolean'
        ? record.browserNotifications
        : defaults.browserNotifications,
  }
}

export function loadPreferences(storage: Storage = window.localStorage): Preferences {
  return parsePreferences(
    storage.getItem(PREFS_STORAGE_KEY),
    storage.getItem(LEGACY_THEME_KEY),
  )
}

export function savePreferences(
  preferences: Preferences,
  storage: Storage = window.localStorage,
): void {
  storage.setItem(
    PREFS_STORAGE_KEY,
    JSON.stringify({ version: PREFS_VERSION, ...preferences }),
  )
  storage.removeItem(LEGACY_THEME_KEY)
}

export function resolveTheme(
  theme: ThemePreference,
  systemTheme: 'light' | 'dark',
): 'light' | 'dark' {
  return theme === 'system' ? systemTheme : theme
}

export function resolveReducedMotion(
  preference: ReducedMotionPreference,
  systemReduced: boolean,
): boolean {
  if (preference === 'system') return systemReduced
  return preference === 'reduce'
}

export function getTimeZoneOptions(current: string): string[] {
  const values = new Set<string>(['UTC', ...FALLBACK_TIME_ZONES, current])
  const supportedValuesOf = (
    Intl as typeof Intl & {
      supportedValuesOf?: (key: 'timeZone') => string[]
    }
  ).supportedValuesOf

  if (typeof supportedValuesOf === 'function') {
    for (const zone of supportedValuesOf('timeZone')) values.add(zone)
  }

  return [...values].filter(Boolean).sort((a, b) => a.localeCompare(b))
}
