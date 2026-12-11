import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'

export interface CopyValueProps {
  value: string
  label: string
}

export function CopyValue({ value, label }: CopyValueProps) {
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
        aria-label={copied ? `${label} copiado` : `Copiar ${label}`}
        title={copied ? 'Copiado' : `Copiar ${label}`}
        onClick={() => void copy()}
      >
        {copied ? <Check className="wb-icon-swap" /> : <Copy />}
      </Button>
      {copied ? (
        <span className="visually-hidden" role="status">
          Copiado
        </span>
      ) : null}
    </span>
  )
}
