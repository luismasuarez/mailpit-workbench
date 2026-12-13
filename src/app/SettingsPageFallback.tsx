import { useI18n } from './i18n-context'
import { Skeleton } from '@/components/ui/skeleton'

export function SettingsPageFallback() {
  const { t } = useI18n()

  return (
    <div className="wb-page" role="status" aria-label={t('settings.loading')}>
      <header className="wb-page__head">
        <div className="wb-page__heading space-y-2">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="h-3 w-56" />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-8">
        <div className="flex shrink-0 gap-1 lg:w-[220px] lg:flex-col">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-9 w-28 lg:w-full" />
          ))}
        </div>
        <div className="min-h-0 min-w-0 flex-1 space-y-4">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-24 w-full max-w-[760px]" />
          <Skeleton className="h-24 w-full max-w-[760px]" />
        </div>
      </div>
    </div>
  )
}
