import { ChevronDown, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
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
  return <span className="visually-hidden"> (abre en una nueva pestaña)</span>
}

export function AboutSection() {
  const info = useInfo()
  const mailpitVersion = info.data?.Version ?? '—'

  return (
    <SettingsSection
      title="Acerca de"
      description="Versiones y licencias de las piezas que forman el workbench."
    >
      <section
        aria-labelledby="settings-about-workbench"
        className="border-b border-border-soft py-4"
      >
        <h3 id="settings-about-workbench" className="text-sm font-semibold">
          Mailpit Workbench
        </h3>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          v{__APP_VERSION__}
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
              title="Abrir la documentación de Mailpit en una nueva pestaña"
            >
              Documentación
              <ExternalLink className="size-3.5" />
              <ExternalLinkNote />
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a
              href={MAILPIT_GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              title="Abrir el repositorio de Mailpit en una nueva pestaña"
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
              title="Abrir el OpenAPI de Mailpit en una nueva pestaña"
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
              Licencias
              <ChevronDown className="size-3.5" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              <li>Mailpit · MIT</li>
              <li>Mailpit Workbench · uso interno</li>
              <li>Dependencias · ver package.json</li>
            </ul>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <div className="pt-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/ajustes/mailpit">Ver estado de runtime</Link>
        </Button>
      </div>
    </SettingsSection>
  )
}
