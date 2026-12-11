import { lazy, Suspense } from 'react'
import { SettingsPageFallback } from './SettingsPageFallback'

const SettingsPage = lazy(async () => {
  const module = await import('@/features/settings/SettingsPage')
  return { default: module.SettingsPage }
})

export function LazySettingsPage() {
  return (
    <Suspense fallback={<SettingsPageFallback />}>
      <SettingsPage />
    </Suspense>
  )
}
