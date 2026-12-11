import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  loadPreferences,
  resolveReducedMotion,
  resolveTheme,
  savePreferences,
  type Preferences,
} from '@/lib/prefs'
import { PreferencesContext } from './preferences-context'

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(loadPreferences)
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  )
  const [systemReducedMotion, setSystemReducedMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  useEffect(() => {
    const themeQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

    const onThemeChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }
    const onMotionChange = (event: MediaQueryListEvent) => {
      setSystemReducedMotion(event.matches)
    }

    themeQuery.addEventListener('change', onThemeChange)
    motionQuery.addEventListener('change', onMotionChange)

    return () => {
      themeQuery.removeEventListener('change', onThemeChange)
      motionQuery.removeEventListener('change', onMotionChange)
    }
  }, [])

  const resolvedTheme = resolveTheme(preferences.theme, systemTheme)
  const resolvedReducedMotion = resolveReducedMotion(
    preferences.reduceMotion,
    systemReducedMotion,
  )

  useEffect(() => {
    const root = document.documentElement
    root.dataset.theme = resolvedTheme
    root.dataset.density = preferences.density
    root.dataset.reducedMotion = resolvedReducedMotion ? 'true' : 'false'
  }, [resolvedTheme, preferences.density, resolvedReducedMotion])

  useEffect(() => {
    savePreferences(preferences)
  }, [preferences])

  const setPreference = useCallback(
    <K extends keyof Preferences,>(key: K, value: Preferences[K]) => {
      setPreferences((current) => ({ ...current, [key]: value }))
    },
    [],
  )

  const value = useMemo(
    () => ({
      preferences,
      resolvedTheme,
      resolvedReducedMotion,
      setPreference,
    }),
    [preferences, resolvedTheme, resolvedReducedMotion, setPreference],
  )

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  )
}
