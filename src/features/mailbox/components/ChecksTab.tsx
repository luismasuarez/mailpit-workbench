import { useState } from 'react'
import type { SpamCheckKind } from '@/api/checks'
import type { MailpitMessageDetail } from '@/api/types'
import { useI18n } from '@/app/i18n-context'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCapabilities } from '@/features/instance/queries'
import { HtmlCheckPanel } from './checks/HtmlCheckPanel'
import { LinkCheckPanel } from './checks/LinkCheckPanel'
import { SpamCheckPanel } from './checks/SpamCheckPanel'

export interface ChecksTabProps {
  messageId: string
  detail: MailpitMessageDetail | null
  loading: boolean
}

type CheckTab = 'html' | 'links' | 'spam'

export function ChecksTab({ messageId, detail, loading }: ChecksTabProps) {
  const { t } = useI18n()
  const capabilities = useCapabilities()
  const [tab, setTab] = useState<CheckTab>('html')
  const [requestedSpamKind, setRequestedSpamKind] =
    useState<SpamCheckKind | null>(null)

  const spamKinds: SpamCheckKind[] = []
  if (capabilities.spamAssassin) spamKinds.push('spamassassin')
  if (capabilities.rspamd) spamKinds.push('rspamd')

  const spamAvailable = spamKinds.length > 0
  const spamKind =
    requestedSpamKind && spamKinds.includes(requestedSpamKind)
      ? requestedSpamKind
      : (spamKinds[0] ?? 'spamassassin')
  const activeTab = tab === 'spam' && !spamAvailable ? 'html' : tab

  const hasHtml = Boolean(detail?.HTML.trim())
  const hasContent = Boolean(detail?.HTML.trim() || detail?.Text.trim())

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => setTab(value as CheckTab)}
      className="flex min-h-0 flex-1 flex-col gap-0"
    >
      <div className="shrink-0 border-b border-border px-3 py-1.5">
        <TabsList aria-label={t('checks.tabs.label')} className="h-7 p-[3px]">
          <TabsTrigger value="html" className="h-6 px-2.5 text-xs">
            HTML
          </TabsTrigger>
          <TabsTrigger value="links" className="h-6 px-2.5 text-xs">
            {t('checks.tabs.links')}
          </TabsTrigger>
          {spamAvailable ? (
            <TabsTrigger value="spam" className="h-6 px-2.5 text-xs">
              Spam
            </TabsTrigger>
          ) : null}
        </TabsList>
      </div>

      <TabsContent
        value="html"
        className="mt-0 min-h-0 flex-1 overflow-y-auto data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
      >
        <HtmlCheckPanel
          messageId={messageId}
          hasHtml={hasHtml}
          loading={loading}
        />
      </TabsContent>

      <TabsContent
        value="links"
        className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
      >
        <LinkCheckPanel
          messageId={messageId}
          hasContent={hasContent}
          loading={loading}
        />
      </TabsContent>

      {spamAvailable ? (
        <TabsContent
          value="spam"
          className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-active:animate-in data-active:fade-in-0 data-active:slide-in-from-bottom-1 data-active:duration-[var(--wb-motion-overlay)]"
        >
          <SpamCheckPanel
            messageId={messageId}
            kinds={spamKinds}
            kind={spamKind}
            onKindChange={setRequestedSpamKind}
            enabled={Boolean(messageId)}
          />
        </TabsContent>
      ) : null}
    </Tabs>
  )
}
