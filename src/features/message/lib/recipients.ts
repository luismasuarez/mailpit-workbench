import { z } from 'zod'

export type ReleaseRecipientsError = 'required' | 'invalid'

const emailSchema = z.string().trim().pipe(z.email())

export interface ParsedReleaseRecipients {
  recipients: string[]
  invalid: string[]
}

/**
 * Parses the release recipient field. Mailpit accepts an array of addresses;
 * the field itself is free text separated by commas, spaces or newlines.
 * Duplicates are removed case-insensitively and invalid addresses are kept
 * apart so the dialog can explain the failure without sending anything.
 */
export function parseReleaseRecipients(raw: string): ParsedReleaseRecipients {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean)
  const seen = new Set<string>()
  const recipients: string[] = []
  const invalid: string[] = []

  for (const token of tokens) {
    const key = token.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    if (emailSchema.safeParse(token).success) recipients.push(token)
    else invalid.push(token)
  }

  return { recipients, invalid }
}

export function validateReleaseRecipients(
  parsed: ParsedReleaseRecipients,
): ReleaseRecipientsError | null {
  if (parsed.recipients.length === 0) return 'required'
  if (parsed.invalid.length > 0) return 'invalid'
  return null
}
