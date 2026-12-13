import { describe, expect, it } from 'vitest'
import {
  parseReleaseRecipients,
  validateReleaseRecipients,
} from './recipients'

describe('parseReleaseRecipients', () => {
  it('splits on commas, spaces, semicolons and newlines', () => {
    expect(
      parseReleaseRecipients(
        'uno@test.local, dos@test.local;tres@test.local\ncuatro@test.local',
      ),
    ).toEqual({
      recipients: [
        'uno@test.local',
        'dos@test.local',
        'tres@test.local',
        'cuatro@test.local',
      ],
      invalid: [],
    })
  })

  it('removes duplicates case-insensitively and keeps invalid tokens apart', () => {
    expect(
      parseReleaseRecipients(
        'Uno@Test.local uno@test.local no-es-email otro@test.local',
      ),
    ).toEqual({
      recipients: ['Uno@Test.local', 'otro@test.local'],
      invalid: ['no-es-email'],
    })
  })
})

describe('validateReleaseRecipients', () => {
  it('returns required when there are no valid recipients', () => {
    expect(
      validateReleaseRecipients({ recipients: [], invalid: [] }),
    ).toBe('required')
  })

  it('returns invalid when at least one token is not an email', () => {
    expect(
      validateReleaseRecipients({
        recipients: ['uno@test.local'],
        invalid: ['no-es-email'],
      }),
    ).toBe('invalid')
  })

  it('returns null when every recipient is valid', () => {
    expect(
      validateReleaseRecipients({
        recipients: ['uno@test.local'],
        invalid: [],
      }),
    ).toBeNull()
  })
})
