import type { ShellStatus } from '../app/AppShell'

export interface SettingsPageProps {
  status: ShellStatus
  mailpitUiUrl: string
  theme: 'dark' | 'light'
  onThemeChange: (theme: 'dark' | 'light') => void
  projectName: string
  projectSlug: string
}

/** Temporary composition while the M-07 settings implementation lands. */
export function SettingsPage({ status, mailpitUiUrl }: SettingsPageProps) {
  return (
    <div className="wb-page wb-page-enter">
      <header className="wb-page__head">
        <div>
          <h1 className="wb-page__title">Settings</h1>
          <p className="wb-page__meta">Apariencia, bandeja, Mailpit, datos y acerca de.</p>
        </div>
      </header>
      <section className="ds-panel" style={{ padding: 16 }}>
        <p className="wb-label-mono">Mailpit</p>
        <p style={{ marginTop: 8 }}>
          {status.connected ? `Conectado · v${status.version}` : 'Sin conexión'} ·{' '}
          <a href={mailpitUiUrl} target="_blank" rel="noreferrer">
            Abrir Mailpit
          </a>
        </p>
      </section>
    </div>
  )
}
