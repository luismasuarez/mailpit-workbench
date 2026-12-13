import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { I18nProvider } from '@/app/i18n'
import { PreferencesProvider } from '@/app/preferences'
import { TooltipProvider } from '@/components/ui/tooltip'
import type { LocalePreference } from '@/lib/i18n/locale'
import {
  DEFAULT_PREFERENCES,
  PREFS_STORAGE_KEY,
  savePreferences,
  type Preferences,
} from '@/lib/prefs'

export function createTestQueryClient({ gcTime = 0 }: { gcTime?: number } = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime },
      mutations: { retry: false },
    },
  })
}

export interface TestProvidersOptions {
  route?: string
  queryClient?: QueryClient
  preferences?: Partial<Preferences>
  locale?: LocalePreference
}

export function createTestWrapper({
  route = '/',
  queryClient = createTestQueryClient(),
  preferences,
  locale,
}: TestProvidersOptions = {}) {
  // Seed the Spanish test default once per test. Re-rendering with the same
  // wrapper must not reset preferences a test has just changed, unless the
  // test explicitly asks for a locale or preferences.
  if (
    preferences !== undefined ||
    locale !== undefined ||
    window.localStorage.getItem(PREFS_STORAGE_KEY) === null
  ) {
    savePreferences({
      ...DEFAULT_PREFERENCES,
      locale: locale ?? 'es',
      ...preferences,
    })
  }

  return function TestWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <PreferencesProvider>
          <I18nProvider>
            <TooltipProvider delayDuration={200}>
              <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
            </TooltipProvider>
          </I18nProvider>
        </PreferencesProvider>
      </QueryClientProvider>
    )
  }
}
