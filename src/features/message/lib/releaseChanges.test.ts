import { describe, expect, it } from 'vitest'
import { createTranslator } from '@/lib/i18n/translate'
import { describeReleaseChanges } from './releaseChanges'

const baseConfig = {
  preserveMessageIDs: true,
  returnPath: 'bounce@test.local',
  overrideFrom: 'override@test.local',
}

describe('describeReleaseChanges', () => {
  it('keeps the Spanish details and technical labels unchanged', () => {
    const t = createTranslator('es')

    expect(describeReleaseChanges(baseConfig, t)).toEqual([
      {
        label: 'Date',
        detail: 'Se reescribe con la fecha y hora del reenvío.',
      },
      { label: 'Bcc', detail: 'Se elimina; no se reenvía la copia oculta.' },
      {
        label: 'Message-ID',
        detail: 'Se conserva el Message-ID original.',
      },
      {
        label: 'Return-Path',
        detail: 'Se fuerza a bounce@test.local.',
      },
      {
        label: 'From',
        detail: 'Se sustituye por override@test.local.',
      },
    ])
  })

  it('translates the details but not the technical labels in English', () => {
    const t = createTranslator('en')
    const changes = describeReleaseChanges(
      {
        preserveMessageIDs: false,
        returnPath: 'bounce@test.local',
        overrideFrom: '',
      },
      t,
    )

    expect(changes).toEqual([
      {
        label: 'Date',
        detail: 'Rewritten with the release date and time.',
      },
      { label: 'Bcc', detail: 'Removed; the Bcc copy is not released.' },
      {
        label: 'Message-ID',
        detail: 'Rewritten with a new Message-ID.',
      },
      {
        label: 'Return-Path',
        detail: 'Forced to bounce@test.local.',
      },
    ])
  })

  it('omits Return-Path and From when their values are empty', () => {
    const t = createTranslator('en')

    expect(
      describeReleaseChanges(
        {
          preserveMessageIDs: true,
          returnPath: '   ',
          overrideFrom: '',
        },
        t,
      ).map((change) => change.label),
    ).toEqual(['Date', 'Bcc', 'Message-ID'])
  })
})
