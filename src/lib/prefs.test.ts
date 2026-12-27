import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_PREFERENCES,
  getTimeZoneOptions,
  loadPreferences,
  parsePreferences,
  PREFS_STORAGE_KEY,
  resolveReducedMotion,
  resolveTheme,
  savePreferences,
  type Preferences,
} from './prefs'

const base: Preferences = { ...DEFAULT_PREFERENCES, timeZone: 'UTC' }

afterEach(() => {
  window.localStorage.clear()
})

describe('preferences', () => {
  it('returns the documented defaults when storage is empty', () => {
    const preferences = parsePreferences(null, null, base)

    expect(preferences).toEqual({
      locale: 'system',
      theme: 'system',
      density: 'compact',
      reduceMotion: 'system',
      pageSize: 50,
      timeZone: 'UTC',
      markReadOnOpen: true,
      browserNotifications: false,
    })
  })

  it('falls back field by field for invalid values', () => {
    const raw = JSON.stringify({
      version: 1,
      theme: 'blue',
      density: 'huge',
      reduceMotion: 'sometimes',
      pageSize: 75,
      timeZone: 'Mars/Olympus',
      markReadOnOpen: 'yes',
      browserNotifications: 'yes',
    })

    expect(parsePreferences(raw, null, base)).toEqual(base)
  })

  it('parses a valid locale preference and falls back to system', () => {
    expect(parsePreferences(JSON.stringify({ locale: 'en' }), null, base).locale).toBe('en')
    expect(parsePreferences(JSON.stringify({ locale: 'es' }), null, base).locale).toBe('es')
    expect(parsePreferences(JSON.stringify({ locale: 'fr' }), null, base).locale).toBe(
      'system',
    )
  })

  it('migrates the legacy wb.theme value when no theme preference exists', () => {
    expect(parsePreferences(null, 'light', base).theme).toBe('light')
    expect(parsePreferences(null, 'dark', base).theme).toBe('dark')
    expect(parsePreferences(null, 'sepia', base).theme).toBe('system')
  })

  it('prefers the explicit theme over the legacy value', () => {
    const raw = JSON.stringify({ version: 1, theme: 'dark' })

    expect(parsePreferences(raw, 'light', base).theme).toBe('dark')
  })

  it('loads legacy storage and migrates it to wb.prefs on save', () => {
    window.localStorage.setItem('wb.theme', 'light')

    const loaded = loadPreferences()
    expect(loaded.theme).toBe('light')

    savePreferences(loaded)
    expect(window.localStorage.getItem('wb.theme')).toBeNull()

    const stored = JSON.parse(window.localStorage.getItem(PREFS_STORAGE_KEY) ?? '{}')
    expect(stored).toMatchObject({ version: 1, theme: 'light' })
  })

  it('parses the browser notification preference and falls back to disabled', () => {
    expect(
      parsePreferences(JSON.stringify({ browserNotifications: true }), null, base)
        .browserNotifications,
    ).toBe(true)
    expect(
      parsePreferences(JSON.stringify({ browserNotifications: false }), null, base)
        .browserNotifications,
    ).toBe(false)
    expect(
      parsePreferences(JSON.stringify({ browserNotifications: 'yes' }), null, base)
        .browserNotifications,
    ).toBe(false)
  })

  it('resolves system and explicit themes', () => {
    expect(resolveTheme('system', 'dark')).toBe('dark')
    expect(resolveTheme('system', 'light')).toBe('light')
    expect(resolveTheme('light', 'dark')).toBe('light')
    expect(resolveTheme('dark', 'light')).toBe('dark')
  })

  it('resolves system, reduce and none motion preferences', () => {
    expect(resolveReducedMotion('system', true)).toBe(true)
    expect(resolveReducedMotion('system', false)).toBe(false)
    expect(resolveReducedMotion('reduce', false)).toBe(true)
    expect(resolveReducedMotion('none', true)).toBe(false)
  })

  it('keeps the current timezone in the IANA options', () => {
    const options = getTimeZoneOptions('Europe/Madrid')
    expect(options).toContain('Europe/Madrid')
    expect(options).toContain('UTC')
    expect(options).toEqual([...options].sort((a, b) => a.localeCompare(b)))
  })
})
