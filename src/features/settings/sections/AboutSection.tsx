import { ChevronDown, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useI18n } from '@/app/i18n-context'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { useInfo } from '@/features/instance/queries'
import { SettingsSection } from '../components/SettingsSection'
import {
  MAILPIT_DOCS_URL,
  MAILPIT_GITHUB_URL,
  MAILPIT_OPENAPI_URL,
} from '../links'

function ExternalLinkNote() {
  const { t } = useI18n()
  return <span className="visually-hidden">{t('common.newTab')}</span>
}

export function AboutSection() {
  const { t } = useI18n()
  const info = useInfo()
  const mailpitVersion = info.data?.Version ?? '—'

  return (
    <SettingsSection
      title={t('settings.section.about')}
      description={t('settings.about.description')}
    >
      <section
        aria-labelledby="settings-about-workbench"
        className="border-b border-border-soft py-4"
      >
        <div className="flex items-center gap-3">
          <img
            src="/logo.svg"
            alt=""
            width={40}
            height={40}
            className="size-10 shrink-0"
          />
          <div>
            <h3 id="settings-about-workbench" className="text-sm font-semibold">
              Mailpit Workbench
            </h3>
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              v{__APP_VERSION__}
            </p>
          </div>
        </div>
        <p className="mt-2 max-w-[60ch] text-xs text-muted-foreground">
          {t('settings.about.unofficial')}
        </p>
      </section>

      <section
        aria-labelledby="settings-about-mailpit"
        className="border-b border-border-soft py-4"
      >
        <h3 id="settings-about-mailpit" className="text-sm font-semibold">
          Mailpit {mailpitVersion}
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <a
              href={MAILPIT_DOCS_URL}
              target="_blank"
              rel="noreferrer"
              title={t('settings.about.docsTitle')}
            >
              {t('settings.about.docs')}
              <ExternalLink className="size-3.5" />
              <ExternalLinkNote />
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a
              href={MAILPIT_GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              title={t('settings.about.githubTitle')}
            >
              GitHub
              <ExternalLink className="size-3.5" />
              <ExternalLinkNote />
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a
              href={MAILPIT_OPENAPI_URL}
              target="_blank"
              rel="noreferrer"
              title={t('settings.about.openapiTitle')}
            >
              OpenAPI
              <ExternalLink className="size-3.5" />
              <ExternalLinkNote />
            </a>
          </Button>
        </div>
      </section>

      <div className="border-b border-border-soft py-4">
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button type="button" variant="ghost" size="sm" className="-ml-2">
              {t('settings.about.licenses')}
              <ChevronDown className="size-3.5" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              <li>Mailpit · MIT</li>
              <li>{t('settings.about.licenseWorkbench')}</li>
              <li>{t('settings.about.licenseDependencies')}</li>
            </ul>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <div className="pt-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/ajustes/mailpit">{t('settings.about.runtimeStatus')}</Link>
        </Button>
      </div>
    </SettingsSection>
  )
}
