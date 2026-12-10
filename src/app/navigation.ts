import type { IconName } from '../components/ds/Icon'

export type ViewName =
  | 'inbox'
  | 'templates'
  | 'fixtures'
  | 'scenarios'
  | 'runs'
  | 'chaos'
  | 'release'
  | 'settings'

export interface NavItem {
  view: ViewName
  label: string
  icon: IconName
  group: 'workspace' | 'operations'
  /** Implemented in this build. */
  ready: boolean
  /** Reason shown when the view is not ready yet. */
  reason?: string
}

export const navItems: NavItem[] = [
  { view: 'inbox', label: 'Inbox', icon: 'inbox', group: 'workspace', ready: true },
  {
    view: 'templates',
    label: 'Plantillas',
    icon: 'file',
    group: 'workspace',
    ready: false,
    reason: 'Disponible en S3: plantillas versionadas con preview y variables.',
  },
  {
    view: 'fixtures',
    label: 'Fixtures',
    icon: 'layers',
    group: 'workspace',
    ready: false,
    reason: 'Disponible en S3: fixtures reutilizables por proyecto.',
  },
  {
    view: 'scenarios',
    label: 'Escenarios',
    icon: 'flask',
    group: 'workspace',
    ready: false,
    reason: 'Disponible en S3: escenarios con pasos y assertions.',
  },
  {
    view: 'runs',
    label: 'Runs',
    icon: 'play',
    group: 'workspace',
    ready: false,
    reason: 'Disponible en S5: corridas con timeline y assertions.',
  },
  {
    view: 'chaos',
    label: 'Chaos',
    icon: 'zap',
    group: 'operations',
    ready: false,
    reason: 'Disponible en S6: triggers de sender, recipient y auth.',
  },
  {
    view: 'release',
    label: 'Release',
    icon: 'lock',
    group: 'operations',
    ready: false,
    reason: 'Requiere relay SMTP. Configura MP_SMTP_RELAY_* para habilitar release.',
  },
  { view: 'settings', label: 'Settings', icon: 'settings', group: 'operations', ready: true },
]

export function viewTitle(view: ViewName): string {
  return navItems.find((item) => item.view === view)?.label ?? 'Inbox'
}
