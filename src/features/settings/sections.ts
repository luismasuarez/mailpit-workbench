export const SETTINGS_SECTIONS = [
  { id: 'apariencia', label: 'Apariencia' },
  { id: 'bandeja', label: 'Bandeja' },
  { id: 'mailpit', label: 'Mailpit' },
  { id: 'entrega', label: 'Entrega' },
  { id: 'checks', label: 'Checks' },
  { id: 'tags', label: 'Tags' },
  { id: 'chaos', label: 'Chaos' },
  { id: 'acerca-de', label: 'Acerca de' },
] as const

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]['id']

export function isSettingsSection(value: string | undefined): value is SettingsSection {
  return SETTINGS_SECTIONS.some((section) => section.id === value)
}

export function settingsSectionLabel(value: string | null | undefined): string | null {
  return SETTINGS_SECTIONS.find((section) => section.id === value)?.label ?? null
}
