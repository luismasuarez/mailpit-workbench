import { createContext, useContext } from 'react'
import type { Preferences } from '@/lib/prefs'

export interface PreferencesContextValue {
  preferences: Preferences
  resolvedTheme: 'light' | 'dark'
  resolvedReducedMotion: boolean
  setPreference: <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) => void
}

export const PreferencesContext = createContext<PreferencesContextValue | null>(null)

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext)
  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider.')
  }
  return context
}
