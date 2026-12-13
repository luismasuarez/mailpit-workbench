import { describe, expect, it } from 'vitest'
import { createTranslator } from '@/lib/i18n/translate'
import { makeChaos } from '@/test/fixtures'
import {
  chaosSummary,
  formatChaosEffect,
  hasActiveChaos,
  isChaosDirty,
  toChaosDraft,
  triggerEffect,
  validateChaosDraft,
  zeroChaosTriggers,
} from './chaos'

describe('formatChaosEffect', () => {
  it('describes the 0, 50 and 100 percent cases', () => {
    expect(formatChaosEffect(0, 451)).toBe('Desactivado')
    expect(formatChaosEffect(50, 451)).toBe(
      'Aproximadamente 1 de cada 2 correos recibirá un 451',
    )
    expect(formatChaosEffect(100, 451)).toBe('Todos los correos fallarán')
  })

  it('uses the configured error code and approximates other rates', () => {
    expect(formatChaosEffect(25, 550)).toBe(
      'Aproximadamente 1 de cada 4 correos recibirá un 550',
    )
    expect(formatChaosEffect(75, 451)).toBe(
      'Aproximadamente 75 de cada 100 correos recibirá un 451',
    )
  })

  it('marks invalid draft values in the effect line', () => {
    expect(
      triggerEffect({ errorCode: '451', probability: '101' }),
    ).toBe('Probabilidad no válida')
    expect(
      triggerEffect({ errorCode: '399', probability: '50' }),
    ).toBe('Código de error no válido')
  })
})

describe('chaos copy in English', () => {
  const en = createTranslator('en')

  it('formats effects and validation errors when t is passed', () => {
    expect(formatChaosEffect(0, 451, en)).toBe('Disabled')
    expect(formatChaosEffect(50, 451, en)).toBe(
      'About 1 in 2 emails will receive a 451',
    )
    expect(formatChaosEffect(100, 451, en)).toBe('Every email will fail')
    expect(formatChaosEffect(25, 550, en)).toBe(
      'About 1 in 4 emails will receive a 550',
    )
    expect(formatChaosEffect(75, 451, en)).toBe(
      'About 75 in 100 emails will receive a 451',
    )
    expect(triggerEffect({ errorCode: '451', probability: '101' }, en)).toBe(
      'Invalid probability',
    )
    expect(triggerEffect({ errorCode: '399', probability: '50' }, en)).toBe(
      'Invalid error code',
    )
  })

  it('validates the draft and summarizes the banner in English', () => {
    const errors = validateChaosDraft(
      {
        Sender: { errorCode: '399', probability: '101' },
        Recipient: { errorCode: '451', probability: '0' },
        Authentication: { errorCode: '500.5', probability: '-1' },
      },
      en,
    )

    expect(errors.Sender).toEqual({
      errorCode: 'The code must be an integer between 400 and 599.',
      probability: 'The probability must be an integer between 0 and 100.',
    })

    const triggers = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
      Recipient: { ErrorCode: 451, Probability: 25 },
      Authentication: { ErrorCode: 535, Probability: 0 },
    })

    expect(chaosSummary(triggers, en)).toBe(
      'CHAOS ACTIVE · Sender 50% · Recipient 25% · Auth 0%',
    )
  })
})

describe('chaos draft helpers', () => {
  it('validates error codes 400-599 and probabilities 0-100', () => {
    const errors = validateChaosDraft({
      Sender: { errorCode: '399', probability: '101' },
      Recipient: { errorCode: '451', probability: '0' },
      Authentication: { errorCode: '500.5', probability: '-1' },
    })

    expect(errors.Sender).toEqual({
      errorCode: 'El código debe ser un número entero entre 400 y 599.',
      probability: 'La probabilidad debe ser un número entero entre 0 y 100.',
    })
    expect(errors.Recipient).toBeUndefined()
    expect(errors.Authentication).toBeDefined()
  })

  it('detects dirty values against the loaded baseline', () => {
    const triggers = makeChaos()
    const baseline = toChaosDraft(triggers)
    const draft = toChaosDraft(triggers)

    expect(isChaosDirty(draft, baseline)).toBe(false)
    draft.Sender.probability = '50'
    expect(isChaosDirty(draft, baseline)).toBe(true)
  })

  it('summarizes active triggers and zeroes all probabilities', () => {
    const triggers = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
      Recipient: { ErrorCode: 451, Probability: 25 },
      Authentication: { ErrorCode: 535, Probability: 0 },
    })

    expect(hasActiveChaos(triggers)).toBe(true)
    expect(chaosSummary(triggers)).toBe(
      'CHAOS ACTIVO · Sender 50% · Recipient 25% · Auth 0%',
    )

    const disabled = zeroChaosTriggers(triggers)
    expect(hasActiveChaos(disabled)).toBe(false)
    expect(disabled).toEqual({
      Sender: { ErrorCode: 451, Probability: 0 },
      Recipient: { ErrorCode: 451, Probability: 0 },
      Authentication: { ErrorCode: 535, Probability: 0 },
    })
  })
})
