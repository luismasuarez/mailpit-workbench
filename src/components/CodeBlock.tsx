import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { useI18n } from '@/app/i18n-context'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

export interface CodeVariant {
  id: string
  label: string
  code: string
}

export interface CodeBlockProps {
  variants: readonly CodeVariant[]
  label?: string
  className?: string
}

export function CodeBlock({ variants, label, className }: CodeBlockProps) {
  const { t } = useI18n()
  const [activeId, setActiveId] = useState(variants[0]?.id ?? '')
  const [copied, setCopied] = useState(false)

  const active = variants.find((variant) => variant.id === activeId) ?? variants[0]
  if (!active) return null

  const copy = async () => {
    if (!navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(active.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard access can be blocked by the browser; the code remains visible.
    }
  }

  const copyButton = (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      onClick={() => void copy()}
    >
      {copied ? (
        <Check data-icon="inline-start" />
      ) : (
        <Copy data-icon="inline-start" />
      )}
      {copied ? t('code.copied') : t('code.copy')}
    </Button>
  )

  const header = (
    <div className="flex items-center justify-between gap-2 border-b border-border-soft px-2 py-1">
      <div className="flex min-w-0 items-center gap-2">
        {label ? (
          <span className="font-mono text-[10px] tracking-[0.12em] text-muted-foreground uppercase">
            {label}
          </span>
        ) : null}
        {variants.length > 1 ? (
          <TabsList
            variant="line"
            aria-label={t('code.variants')}
            className="h-6 gap-1 p-0"
          >
            {variants.map((variant) => (
              <TabsTrigger
                key={variant.id}
                value={variant.id}
                className="h-6 px-2 text-[11px] after:hidden"
              >
                {variant.label}
              </TabsTrigger>
            ))}
          </TabsList>
        ) : null}
      </div>
      {copyButton}
    </div>
  )

  const code = (value: string) => (
    <pre className="m-0 overflow-x-auto px-3 py-2.5 font-mono text-[11.5px] leading-relaxed">
      <code>{value}</code>
    </pre>
  )

  return (
    <div
      className={cn(
        'overflow-hidden rounded-lg border border-border-soft bg-[var(--wb-code-bg)]',
        className,
      )}
    >
      {variants.length > 1 ? (
        <Tabs value={active.id} onValueChange={setActiveId} className="gap-0">
          {header}
          {variants.map((variant) => (
            <TabsContent key={variant.id} value={variant.id} className="mt-0">
              {code(variant.code)}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <>
          {header}
          {code(active.code)}
        </>
      )}
    </div>
  )
}
