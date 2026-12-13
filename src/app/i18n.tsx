import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { resolveLocale } from '@/lib/i18n/locale'
import { createPluralizer, createTranslator } from '@/lib/i18n/translate'
import { I18nContext } from './i18n-context'
import { usePreferences } from './preferences-context'

export function I18nProvider({ children }: { children: ReactNode }) {
  const { preferences } = usePreferences()
  const [, refreshLocale] = useState(0)

  useEffect(() => {
    if (preferences.locale !== 'system') return

    const onLanguageChange = () => refreshLocale((version) => version + 1)
    window.addEventListener('languagechange', onLanguageChange)

    return () => window.removeEventListener('languagechange', onLanguageChange)
  }, [preferences.locale])

  // The version counter above forces a re-read of navigator.languages when the
  // browser language changes while the preference is "system".
  const locale = resolveLocale(preferences.locale)
  const t = useMemo(() => createTranslator(locale), [locale])
  const plural = useMemo(() => createPluralizer(locale, t), [locale, t])

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  const value = useMemo(() => ({ locale, t, plural }), [locale, t, plural])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}
