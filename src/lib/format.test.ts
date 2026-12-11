import { describe, expect, it } from 'vitest'
import { formatDuration } from './format'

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
