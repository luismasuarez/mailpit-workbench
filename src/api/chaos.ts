import { jsonBody, request } from './http'
import type { ChaosTrigger, ChaosTriggers } from './types'
import type { components } from './types.gen'

const DEFAULT_ERROR_CODE: Record<keyof ChaosTriggers, number> = {
  Sender: 451,
  Recipient: 451,
  Authentication: 535,
}

function normalizeTrigger(
  raw: components['schemas']['ChaosTrigger'] | undefined,
  fallbackCode: number,
): ChaosTrigger {
  const code = raw?.ErrorCode
  const probability = raw?.Probability

  return {
    ErrorCode:
      Number.isInteger(code) && (code as number) > 0
        ? (code as number)
        : fallbackCode,
    Probability:
      Number.isInteger(probability) && (probability as number) >= 0
        ? (probability as number)
        : 0,
  }
}

/** Fills omitted triggers so the UI can always edit all three. */
function normalizeTriggers(raw: components['schemas']['ChaosTriggers']): ChaosTriggers {
  return {
    Sender: normalizeTrigger(raw.Sender, DEFAULT_ERROR_CODE.Sender),
    Recipient: normalizeTrigger(raw.Recipient, DEFAULT_ERROR_CODE.Recipient),
    Authentication: normalizeTrigger(
      raw.Authentication,
      DEFAULT_ERROR_CODE.Authentication,
    ),
  }
}

/**
 * Reads the global Chaos configuration. Mailpit answers 400 with
 * "Chaos is not enabled" when the instance was started without the flag.
 */
export function getChaos(signal?: AbortSignal): Promise<ChaosTriggers> {
  return request<components['schemas']['ChaosTriggers']>(
    '/api/v1/chaos',
    signal ? { signal } : undefined,
  ).then(normalizeTriggers)
}

/**
 * Replaces the three triggers. The API has no global switch and resets any
 * omitted trigger to 0 %, so the UI always sends the complete object.
 */
export async function setChaos(triggers: ChaosTriggers): Promise<ChaosTriggers> {
  const response = await request<components['schemas']['ChaosTriggers']>(
    '/api/v1/chaos',
    {
      method: 'PUT',
      ...jsonBody(triggers),
    },
  )

  return normalizeTriggers(response)
}
