import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useI18n } from '@/app/i18n-context'
import { Button } from '@/components/ui/button'

export interface CopyValueProps {
  value: string
  label: string
}

export function CopyValue({ value, label }: CopyValueProps) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    if (!navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard access can be blocked by the browser; the value remains visible.
    }
  }

  return (
    <span className="inline-flex items-center">
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={
          copied
            ? t('common.copiedNamed', { label })
            : t('common.copyNamed', { label })
        }
        title={
          copied ? t('common.copied') : t('common.copyNamed', { label })
        }
        onClick={() => void copy()}
      >
        {copied ? <Check className="wb-icon-swap" /> : <Copy />}
      </Button>
      {copied ? (
        <span className="visually-hidden" role="status">
          {t('common.copied')}
        </span>
      ) : null}
    </span>
  )
}
