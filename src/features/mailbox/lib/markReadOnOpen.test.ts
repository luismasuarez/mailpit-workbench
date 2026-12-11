import { describe, expect, it } from 'vitest'
import { shouldMarkReadOnOpen } from './markReadOnOpen'

describe('shouldMarkReadOnOpen', () => {
  it('marks unread messages when the preference is enabled', () => {
    expect(shouldMarkReadOnOpen({ markReadOnOpen: true, read: false })).toBe(true)
  })

  it('does nothing when the preference is disabled', () => {
    expect(shouldMarkReadOnOpen({ markReadOnOpen: false, read: false })).toBe(false)
  })

  it('does nothing when the message is already read', () => {
    expect(shouldMarkReadOnOpen({ markReadOnOpen: true, read: true })).toBe(false)
  })
})
