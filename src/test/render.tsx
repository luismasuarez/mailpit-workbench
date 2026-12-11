import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { PreferencesProvider } from '@/app/preferences'
import {
  DEFAULT_PREFERENCES,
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
}

export function createTestWrapper({
  route = '/',
  queryClient = createTestQueryClient(),
  preferences,
}: TestProvidersOptions = {}) {
  if (preferences) {
    savePreferences({ ...DEFAULT_PREFERENCES, ...preferences })
  }

  return function TestWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <PreferencesProvider>
          <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
        </PreferencesProvider>
      </QueryClientProvider>
    )
  }
}
