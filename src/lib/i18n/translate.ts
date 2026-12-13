import type { Locale } from './locale'
import { en, type MessageKey } from './messages/en'
import { es } from './messages/es'

export type { MessageKey } from './messages/en'

export type MessageParams = Record<string, string | number>
export type Translate = (key: MessageKey, params?: MessageParams) => string
export type Catalog = Partial<Record<MessageKey, string>>

export type PluralKey =
  | 'mailbox.messages'
  | 'mailbox.unread'
  | 'mailbox.attachments'
  | 'mailbox.markedRead'
  | 'mailbox.deleted'
  | 'mailbox.deleteMessages'
  | 'message.inlineImages'
  | 'message.release.validRecipients'
  | 'checks.html.computed'
  | 'checks.html.tests'
  | 'checks.html.nodes'
  | 'checks.links.count'
  | 'checks.links.errors'
  | 'composer.attachments.count'
  | 'tags.count'
  | 'tags.messages'

export type TranslatePlural = (
  key: PluralKey,
  count: number,
  params?: MessageParams,
) => string

const CATALOGS: Record<Locale, Record<MessageKey, string>> = { en, es }

export function interpolate(template: string, params?: MessageParams): string {
  if (!params) return template

  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = params[name]
    return value === undefined ? placeholder : String(value)
  })
}

// Pure lookup kept separate so the English/key fallback can be tested without
// building an incomplete catalog through the typed provider API.
export function translateKey(
  key: MessageKey,
  catalog: Catalog,
  params?: MessageParams,
): string {
  return interpolate(catalog[key] ?? en[key] ?? key, params)
}

export function createTranslator(locale: Locale): Translate {
  const catalog = CATALOGS[locale] ?? en
  return (key, params) => translateKey(key, catalog, params)
}

export function createPluralizer(locale: Locale, t: Translate): TranslatePlural {
  const rules = new Intl.PluralRules(locale)

  return (key, count, params) => {
    const suffix = rules.select(count) === 'one' ? 'one' : 'other'
    return t(`${key}.${suffix}` as MessageKey, { ...params, count })
  }
}
