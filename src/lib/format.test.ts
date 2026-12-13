import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatDuration, formatFullDate, formatListDate, formatRelative } from './format'

describe('formatDuration', () => {
  it('formats seconds', () => {
    expect(formatDuration(0)).toBe('0 s')
    expect(formatDuration(45)).toBe('45 s')
  })

  it('formats minutes', () => {
    expect(formatDuration(60)).toBe('1 min')
    expect(formatDuration(90)).toBe('1 min')
    expect(formatDuration(3599)).toBe('59 min')
  })

  it('formats hours', () => {
    expect(formatDuration(3600)).toBe('1 h')
    expect(formatDuration(86399)).toBe('23 h')
  })

  it('formats days', () => {
    expect(formatDuration(86400)).toBe('1 d')
    expect(formatDuration(172800)).toBe('2 d')
  })

  it('returns a dash for missing or invalid values', () => {
    expect(formatDuration(null)).toBe('—')
    expect(formatDuration(undefined)).toBe('—')
    expect(formatDuration(-1)).toBe('—')
    expect(formatDuration(Number.NaN)).toBe('—')
  })
})

describe('localized dates', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-11T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('formats the full date in English and Spanish', () => {
    expect(formatFullDate('2026-01-15T10:00:00Z', 'en', 'UTC')).toContain('January')
    expect(formatFullDate('2026-01-15T10:00:00Z', 'es', 'UTC')).toContain('enero')
  })

  it('formats the list date in English and Spanish', () => {
    expect(formatListDate('2026-11-20T10:00:00Z', 'en', 'UTC')).toContain('Nov')
    expect(formatListDate('2026-11-20T10:00:00Z', 'es', 'UTC')).toContain('nov')
  })

  it('formats relative dates in English and Spanish', () => {
    expect(formatRelative('2026-12-08T12:00:00Z', 'en')).toContain('days')
    expect(formatRelative('2026-12-08T12:00:00Z', 'en')).toContain('ago')
    expect(formatRelative('2026-12-08T12:00:00Z', 'es')).toContain('hace')
  })

  it('keeps the hour12 time for same-day list dates', () => {
    expect(formatListDate('2026-12-11T09:30:00Z', 'en', 'UTC')).toBe('9:30 AM')
  })
})
