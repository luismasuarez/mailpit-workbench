import { useState } from 'react';
import { useReadiness } from './lib/readiness';
import { applyTheme, nextTheme, readTheme, type Theme } from './lib/theme';
import { EmptySection } from './pages/EmptySection';
import { getSection, useHashSection } from './routes';
import { AppShell } from './shell/AppShell';
import { Sidebar } from './shell/Sidebar';
import { Topbar } from './shell/Topbar';

function nextStepFor(sectionId: string): string {
  if (sectionId === 'inbox') {
    return 'Envía un correo a 127.0.0.1:1025; la bandeja por proyecto llega en S3.';
  }
  return 'El shell ya expone esta sección; la funcionalidad llega en su slice.';
}

export function App() {
  const [sectionId, navigate] = useHashSection();
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => readTheme());
  const readiness = useReadiness();
  const section = getSection(sectionId);

  const toggleTheme = () => {
    const next = nextTheme(theme);
    setTheme(next);
    applyTheme(next);
  };

  const footer =
    readiness.status === 'ready'
      ? `Mailpit ${readiness.version ?? 'conectado'} · S1 · shell`
      : readiness.status === 'loading'
        ? 'Mailpit… · S1 · shell'
        : 'Mailpit sin conexión · S1 · shell';

  return (
    <>
      <a className="skip-link" href="#main-content">
        Saltar al contenido
      </a>
      <AppShell
        topbar={
          <Topbar
            section={section}
            sidebarOpen={sidebarOpen}
            onToggleSidebar={() => setSidebarOpen((open) => !open)}
            theme={theme}
            onToggleTheme={toggleTheme}
            readiness={readiness}
          />
        }
        sidebar={
          <Sidebar
            active={sectionId}
            collapsed={collapsed}
            open={sidebarOpen}
            onNavigate={navigate}
            onToggleCollapsed={() => setCollapsed((value) => !value)}
            onClose={() => setSidebarOpen(false)}
          />
        }
        backdrop={
          sidebarOpen ? (
            <button
              type="button"
              className="sidebar__backdrop"
              aria-label="Cerrar navegación"
              onClick={() => setSidebarOpen(false)}
            />
          ) : null
        }
        footer={footer}
      >
        <EmptySection
          title={`${section.label} llega en ${section.slice}`}
          description={section.description}
          slice={section.slice}
          nextStep={nextStepFor(section.id)}
        />
      </AppShell>
    </>
  );
}
