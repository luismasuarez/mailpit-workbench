import { AlertTriangle, ExternalLink, Mail } from 'lucide-react'
import type { MailpitMessageDetail } from '@/api/types'
import { useI18n } from '@/app/i18n-context'
import {
  resolveUnsubscribeLinks,
  unsubscribeLinkKind,
} from '@/lib/unsubscribe'

export interface UnsubscribeSectionProps {
  data: MailpitMessageDetail['ListUnsubscribe']
}

export function UnsubscribeSection({ data }: UnsubscribeSectionProps) {
  const { t } = useI18n()

  if (!data.Header) return null

  const links = resolveUnsubscribeLinks(data.Links, data.Header)

  return (
    <section aria-labelledby="unsubscribe-heading">
      <p
        id="unsubscribe-heading"
        className="mb-2 font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground"
      >
        {t('message.subscription')}
      </p>
      <p className="font-mono text-[11px] break-all text-muted-foreground">{data.Header}</p>

      {data.HeaderPost ? (
        <p className="mt-1.5 font-mono text-[10px] break-all text-muted-foreground">
          <span className="text-foreground">List-Unsubscribe-Post:</span>{' '}
          {data.HeaderPost}
        </p>
      ) : null}

      {links.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {links.map((link) => {
            const kind = unsubscribeLinkKind(link)
            if (kind === 'other') {
              return (
                <li key={link} className="font-mono text-[11px] break-all text-muted-foreground">
                  {link}
                </li>
              )
            }

            return (
              <li key={link}>
                <a
                  href={link}
                  {...(kind === 'mailto'
                    ? {}
                    : { target: '_blank', rel: 'noreferrer' })}
                  className="inline-flex max-w-full items-start gap-1.5 text-[11px] break-all text-[var(--wb-tertiary)] underline-offset-2 hover:underline"
                  title={link}
                >
                  {kind === 'mailto' ? (
                    <Mail className="mt-0.5 size-3 shrink-0" />
                  ) : (
                    <ExternalLink className="mt-0.5 size-3 shrink-0" />
                  )}
                  <span>{link}</span>
                </a>
              </li>
            )
          })}
        </ul>
      ) : null}

      {data.Errors ? (
        <p
          role="alert"
          className="mt-2 flex items-start gap-1.5 text-xs text-[var(--wb-warning)]"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          <span>{data.Errors}</span>
        </p>
      ) : null}
    </section>
  )
}
