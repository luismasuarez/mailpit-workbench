export const LOCALES = ['en', 'es'] as const

export type Locale = (typeof LOCALES)[number]
export type LocalePreference = 'system' | Locale

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'es'
}

export function isLocalePreference(value: unknown): value is LocalePreference {
  return value === 'system' || isLocale(value)
}

export function getSystemLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return []
  if (navigator.languages?.length) return navigator.languages
  return navigator.language ? [navigator.language] : []
}

export function resolveLocale(
  preference: LocalePreference,
  languages: readonly string[] = getSystemLanguages(),
): Locale {
  if (isLocale(preference)) return preference

  for (const language of languages) {
    const base = language.trim().toLowerCase().split(/[-_]/)[0]
    if (isLocale(base)) return base
  }

  return 'en'
}
