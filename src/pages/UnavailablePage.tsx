import { Button } from '../components/ds/Button'
import { Icon } from '../components/ds/Icon'
import { navItems, viewTitle, type ViewName } from '../app/navigation'

export function UnavailablePage({ view }: { view: ViewName }) {
  const item = navItems.find((nav) => nav.view === view)
  return (
    <div className="wb-page wb-page-enter">
      <header className="wb-page__head">
        <div>
          <h1 className="wb-page__title">{viewTitle(view)}</h1>
          <p className="wb-page__meta">Esta sección todavía no está disponible en este build.</p>
        </div>
      </header>
      <section className="ds-panel" style={{ padding: 'var(--wb-space-xl)', maxWidth: 620 }}>
        <p className="wb-label-mono" style={{ marginBottom: 12 }}>
          Capacidad planificada
        </p>
        <p style={{ font: 'var(--wb-text-section-title)', marginBottom: 8 }}>{item?.reason}</p>
        <p style={{ font: 'var(--wb-text-body-sm)', color: 'var(--wb-text-muted)', marginBottom: 20 }}>
          Mientras tanto puedes revisar el inbox del proyecto, inspeccionar headers y adjuntos, y
          ajustar las preferencias de la bandeja.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="primary" icon="inbox" onClick={() => {
            window.location.hash = '#/inbox'
          }}>
            Volver a Inbox
          </Button>
          <Button icon="settings" onClick={() => {
            window.location.hash = '#/settings'
          }}>
            Abrir Settings
          </Button>
        </div>
      </section>
      <p style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--wb-text-disabled)', font: 'var(--wb-text-body-sm)' }}>
        <Icon name="lock" size={14} />
        No hay botones muertos: cada acción no disponible explica su fase y su alternativa.
      </p>
    </div>
  )
}
