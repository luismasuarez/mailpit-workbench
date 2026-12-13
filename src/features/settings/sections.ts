import type { MessageKey } from '@/lib/i18n/translate'

export const SETTINGS_SECTIONS = [
  { id: 'apariencia', labelKey: 'settings.section.appearance' },
  { id: 'bandeja', labelKey: 'settings.section.mailbox' },
  { id: 'mailpit', labelKey: 'settings.section.mailpit' },
  { id: 'entrega', labelKey: 'settings.section.delivery' },
  { id: 'checks', labelKey: 'settings.section.checks' },
  { id: 'tags', labelKey: 'settings.section.tags' },
  { id: 'chaos', labelKey: 'settings.section.chaos' },
  { id: 'acerca-de', labelKey: 'settings.section.about' },
] as const satisfies ReadonlyArray<{ id: string; labelKey: MessageKey }>

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]['id']

export function isSettingsSection(value: string | undefined): value is SettingsSection {
  return SETTINGS_SECTIONS.some((section) => section.id === value)
}

export function settingsSectionKey(
  value: string | null | undefined,
): MessageKey | null {
  return SETTINGS_SECTIONS.find((section) => section.id === value)?.labelKey ?? null
}
