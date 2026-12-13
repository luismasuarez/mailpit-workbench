import type { ChaosTrigger, ChaosTriggers } from '@/api/types'
import type { MessageKey, Translate } from '@/lib/i18n/translate'

export type ChaosTriggerKey = keyof ChaosTriggers

export interface ChaosTriggerConfig {
  key: ChaosTriggerKey
  label: string
  summaryLabel: string
  descriptionKey: MessageKey
  noteKey?: MessageKey
}

export const CHAOS_TRIGGERS: readonly ChaosTriggerConfig[] = [
  {
    key: 'Sender',
    label: 'Sender',
    summaryLabel: 'Sender',
    descriptionKey: 'chaos.lib.trigger.sender',
  },
  {
    key: 'Recipient',
    label: 'Recipient',
    summaryLabel: 'Recipient',
    descriptionKey: 'chaos.lib.trigger.recipient',
  },
  {
    key: 'Authentication',
    label: 'Authentication',
    summaryLabel: 'Auth',
    descriptionKey: 'chaos.lib.trigger.authentication',
    noteKey: 'chaos.lib.trigger.authenticationNote',
  },
]

/** Input draft keeps raw strings so an empty or invalid value stays editable. */
export interface ChaosTriggerDraft {
  errorCode: string
  probability: string
}

export type ChaosDraft = Record<ChaosTriggerKey, ChaosTriggerDraft>

export type ChaosFieldErrorKey = 'errorCode' | 'probability'

export type ChaosFieldErrors = Partial<
  Record<ChaosTriggerKey, Partial<Record<ChaosFieldErrorKey, string>>>
>

const CODE_RANGE_ERROR = 'El código debe ser un número entero entre 400 y 599.'
const PROBABILITY_RANGE_ERROR =
  'La probabilidad debe ser un número entero entre 0 y 100.'

function codeRangeError(t?: Translate): string {
  return t ? t('chaos.lib.codeRange') : CODE_RANGE_ERROR
}

function probabilityRangeError(t?: Translate): string {
  return t ? t('chaos.lib.probabilityRange') : PROBABILITY_RANGE_ERROR
}

function parseInteger(value: string): number | null {
  const trimmed = value.trim()
  if (!/^-?\d+$/.test(trimmed)) return null
  const parsed = Number(trimmed)
  return Number.isInteger(parsed) ? parsed : null
}

export function toChaosDraft(triggers: ChaosTriggers): ChaosDraft {
  return {
    Sender: {
      errorCode: String(triggers.Sender.ErrorCode),
      probability: String(triggers.Sender.Probability),
    },
    Recipient: {
      errorCode: String(triggers.Recipient.ErrorCode),
      probability: String(triggers.Recipient.Probability),
    },
    Authentication: {
      errorCode: String(triggers.Authentication.ErrorCode),
      probability: String(triggers.Authentication.Probability),
    },
  }
}

export function toChaosTriggers(draft: ChaosDraft): ChaosTriggers {
  const trigger = (key: ChaosTriggerKey): ChaosTrigger => ({
    ErrorCode: Number(draft[key].errorCode),
    Probability: Number(draft[key].probability),
  })

  return {
    Sender: trigger('Sender'),
    Recipient: trigger('Recipient'),
    Authentication: trigger('Authentication'),
  }
}

export function isChaosDirty(a: ChaosDraft, b: ChaosDraft): boolean {
  return CHAOS_TRIGGERS.some(
    ({ key }) =>
      a[key].errorCode.trim() !== b[key].errorCode.trim() ||
      a[key].probability.trim() !== b[key].probability.trim(),
  )
}

export function validateChaosDraft(
  draft: ChaosDraft,
  t?: Translate,
): ChaosFieldErrors {
  const errors: ChaosFieldErrors = {}

  for (const { key } of CHAOS_TRIGGERS) {
    const errorCode = parseInteger(draft[key].errorCode)
    if (errorCode === null || errorCode < 400 || errorCode > 599) {
      errors[key] = { ...errors[key], errorCode: codeRangeError(t) }
    }

    const probability = parseInteger(draft[key].probability)
    if (probability === null || probability < 0 || probability > 100) {
      errors[key] = {
        ...errors[key],
        probability: probabilityRangeError(t),
      }
    }
  }

  return errors
}

export function hasChaosErrors(errors: ChaosFieldErrors): boolean {
  return Object.keys(errors).length > 0
}

export function formatChaosEffect(
  probability: number,
  errorCode: number,
  t?: Translate,
): string {
  if (probability <= 0) return t ? t('chaos.lib.disabled') : 'Desactivado'
  if (probability >= 100) {
    return t ? t('chaos.lib.allFail') : 'Todos los correos fallarán'
  }
  if (probability === 50) {
    return t
      ? t('chaos.lib.half', { code: errorCode })
      : `Aproximadamente 1 de cada 2 correos recibirá un ${errorCode}`
  }
  if (probability < 50) {
    const rate = Math.round(100 / probability)
    return t
      ? t('chaos.lib.oneIn', { rate, code: errorCode })
      : `Aproximadamente 1 de cada ${rate} correos recibirá un ${errorCode}`
  }
  return t
    ? t('chaos.lib.ofHundred', { probability, code: errorCode })
    : `Aproximadamente ${probability} de cada 100 correos recibirá un ${errorCode}`
}

export function triggerEffect(
  draft: ChaosTriggerDraft,
  t?: Translate,
): string {
  const probability = parseInteger(draft.probability)
  const errorCode = parseInteger(draft.errorCode)

  if (probability === null || probability < 0 || probability > 100) {
    return t ? t('chaos.lib.invalidProbability') : 'Probabilidad no válida'
  }
  if (errorCode === null || errorCode < 400 || errorCode > 599) {
    return t ? t('chaos.lib.invalidCode') : 'Código de error no válido'
  }

  return formatChaosEffect(probability, errorCode, t)
}

export function hasActiveChaos(triggers: ChaosTriggers): boolean {
  return CHAOS_TRIGGERS.some(({ key }) => triggers[key].Probability > 0)
}

export function zeroChaosTriggers(triggers: ChaosTriggers): ChaosTriggers {
  return {
    Sender: { ...triggers.Sender, Probability: 0 },
    Recipient: { ...triggers.Recipient, Probability: 0 },
    Authentication: { ...triggers.Authentication, Probability: 0 },
  }
}

/** Same summary the banner shows, including the Auth abbreviation. */
export function chaosSummary(
  triggers: ChaosTriggers,
  t?: Translate,
): string {
  const parts = CHAOS_TRIGGERS.map(
    ({ key, summaryLabel }) => `${summaryLabel} ${triggers[key].Probability}%`,
  ).join(' · ')
  return t ? t('chaos.lib.summary', { parts }) : `CHAOS ACTIVO · ${parts}`
}
