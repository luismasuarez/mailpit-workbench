import { describe, expect, it } from 'vitest'
import { en } from './messages/en'
import { es } from './messages/es'
import type { PluralKey } from './translate'

const PLACEHOLDER = /\{(\w+)\}/g

const PLURAL_KEYS: PluralKey[] = [
  'mailbox.messages',
  'mailbox.unread',
  'mailbox.attachments',
  'mailbox.markedRead',
  'mailbox.deleted',
  'mailbox.deleteMessages',
  'message.inlineImages',
  'message.release.validRecipients',
  'checks.html.computed',
  'checks.html.tests',
  'checks.html.nodes',
  'checks.links.count',
  'checks.links.errors',
  'composer.attachments.count',
  'tags.count',
  'tags.messages',
]

function placeholders(value: string): string[] {
  return [...value.matchAll(PLACEHOLDER)].map((match) => match[1]).sort()
}

describe('message catalogs', () => {
  it('defines the same keys in English and Spanish', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort())
  })

  it('uses the same placeholders for every key', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(es[key]), key).toEqual(placeholders(en[key]))
    }
  })

  it('has no empty values', () => {
    for (const [key, value] of Object.entries(en)) {
      expect(value.trim(), key).not.toBe('')
    }
    for (const [key, value] of Object.entries(es)) {
      expect(value.trim(), key).not.toBe('')
    }
  })

  it('defines one and other for every plural key in both catalogs', () => {
    for (const key of PLURAL_KEYS) {
      for (const suffix of ['one', 'other'] as const) {
        expect(en[`${key}.${suffix}`], `${key}.${suffix}`).toBeTruthy()
        expect(es[`${key}.${suffix}`], `${key}.${suffix}`).toBeTruthy()
      }
    }
  })
})
