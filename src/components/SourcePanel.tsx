import { useMemo, useState } from 'react'
import hljs from 'highlight.js/lib/core'
import plaintext from 'highlight.js/lib/languages/plaintext'
import xml from 'highlight.js/lib/languages/xml'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useI18n } from '@/app/i18n-context'

hljs.registerLanguage('xml', xml)
hljs.registerLanguage('plaintext', plaintext)

export type SourceLanguage = 'xml' | 'plaintext'

export interface SourcePanelProps {
  code: string
  language: SourceLanguage
  label: string
  downloadHref?: string
  downloadLabel?: string
}

export function SourcePanel({
  code,
  language,
  label,
  downloadHref,
  downloadLabel,
}: SourcePanelProps) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const highlighted = useMemo(
    () => hljs.highlight(code, { language, ignoreIllegals: true }).value,
    [code, language],
  )

  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 items-center justify-between border-b border-border px-3 py-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          {label}
        </span>
        <div className="flex items-center gap-1">
          {downloadHref ? (
            <Button asChild variant="ghost" size="xs">
              <a href={downloadHref} download>
                {downloadLabel ?? t('message.source.download')}
              </a>
            </Button>
          ) : null}
          <Button variant="ghost" size="xs" onClick={() => void copy()}>
            {copied ? <Check data-icon="inline-start" /> : <Copy data-icon="inline-start" />}
            {copied ? t('message.source.copied') : t('message.source.copy')}
          </Button>
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {code.trim() ? (
          <pre className="m-0 overflow-x-auto p-4 font-mono text-[12px] leading-relaxed">
            <code
              className={`hljs language-${language}`}
              dangerouslySetInnerHTML={{ __html: highlighted }}
            />
          </pre>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">{t('message.source.empty')}</p>
        )}
      </ScrollArea>
    </div>
  )
}
