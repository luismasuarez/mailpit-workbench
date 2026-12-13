import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getSystemLanguages,
  isLocale,
  isLocalePreference,
  resolveLocale,
} from './locale'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('locale', () => {
  it('resolves system languages by their base tag', () => {
    expect(resolveLocale('system', ['es-AR'])).toBe('es')
    expect(resolveLocale('system', ['en-US'])).toBe('en')
    expect(resolveLocale('system', ['fr-FR'])).toBe('en')
    expect(resolveLocale('system', ['fr-FR', 'es-ES'])).toBe('es')
  })

  it('prefers the first matching system language', () => {
    expect(resolveLocale('system', ['fr-FR', 'en-GB', 'es-ES'])).toBe('en')
  })

  it('falls back to English when there are no system languages', () => {
    expect(resolveLocale('system', [])).toBe('en')
  })

  it('uses navigator.language when navigator.languages is empty', () => {
    vi.stubGlobal('navigator', { languages: [], language: 'es-MX' })

    expect(getSystemLanguages()).toEqual(['es-MX'])
    expect(resolveLocale('system')).toBe('es')
  })

  it('keeps explicit locales regardless of system languages', () => {
    expect(resolveLocale('en', ['es-ES'])).toBe('en')
    expect(resolveLocale('es', ['en-US'])).toBe('es')
  })

  it('validates locales and locale preferences', () => {
    expect(isLocale('en')).toBe(true)
    expect(isLocale('es')).toBe(true)
    expect(isLocale('fr')).toBe(false)
    expect(isLocale(undefined)).toBe(false)

    expect(isLocalePreference('system')).toBe(true)
    expect(isLocalePreference('en')).toBe(true)
    expect(isLocalePreference('es')).toBe(true)
    expect(isLocalePreference('fr')).toBe(false)
    expect(isLocalePreference(1)).toBe(false)
  })
})
