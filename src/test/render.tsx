import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'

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
}

export function createTestWrapper({
  route = '/',
  queryClient = createTestQueryClient(),
}: TestProvidersOptions = {}) {
  return function TestWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
      </QueryClientProvider>
    )
  }
}
