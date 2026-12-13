import { useState } from 'react'
import { Zap } from 'lucide-react'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import { useI18n } from '@/app/i18n-context'
import { Button } from '@/components/ui/button'
import {
  chaosSummary,
  hasActiveChaos,
  zeroChaosTriggers,
} from '@/features/chaos/lib/chaos'
import { useChaos, useSetChaos } from '@/features/chaos/queries'
import { useCapabilities } from '@/features/instance/queries'

/**
 * Persistent global hazard banner. Mailpit has no WebSocket event for chaos,
 * so `useChaos` polls every 30 s while the banner is mounted; a change made by
 * another client becomes visible without a reload.
 */
export function ChaosBanner() {
  const { t } = useI18n()
  const { chaosEnabled } = useCapabilities()
  const chaosQuery = useChaos({ enabled: chaosEnabled })
  const setChaos = useSetChaos()
  const [error, setError] = useState<unknown>(null)

  const triggers = chaosQuery.data

  if (!chaosEnabled || !triggers || !hasActiveChaos(triggers)) return null

  const disableAll = async () => {
    setError(null)
    try {
      await setChaos.mutateAsync(zeroChaosTriggers(triggers))
      toast.success(t('chaos.banner.toast.disabled'))
    } catch (reason) {
      setError(reason)
      toast.error(t('chaos.banner.toast.error'))
    }
  }

  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2"
      style={{
        borderColor: 'color-mix(in srgb, var(--wb-chaos) 38%, transparent)',
        backgroundColor:
          'color-mix(in srgb, var(--wb-chaos) 6%, transparent)',
        backgroundImage:
          'repeating-linear-gradient(-45deg, color-mix(in srgb, var(--wb-chaos) 10%, transparent) 0, color-mix(in srgb, var(--wb-chaos) 10%, transparent) 8px, transparent 8px, transparent 16px)',
      }}
    >
      <Zap
        className="size-4 shrink-0"
        style={{ color: 'var(--wb-chaos)' }}
        aria-hidden="true"
      />
      <p className="min-w-0 font-mono text-[11px] leading-relaxed font-medium tracking-[0.02em] text-foreground">
        {chaosSummary(triggers, t)}
      </p>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {error ? (
          <span className="text-xs text-destructive">
            {describeMailpitError(error, undefined, t)}
          </span>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="xs"
          className="bg-background"
          disabled={setChaos.isPending}
          aria-busy={setChaos.isPending}
          onClick={() => void disableAll()}
        >
          {setChaos.isPending
            ? t('chaos.banner.disabling')
            : t('chaos.banner.disableAll')}
        </Button>
      </div>
    </div>
  )
}
