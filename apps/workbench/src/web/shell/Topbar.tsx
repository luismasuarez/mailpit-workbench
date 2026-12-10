import { Menu, Moon, Sun } from 'lucide-react';
import { Button } from '../components/ui/button';
import { StatusBadge } from '../components/ui/status-badge';
import { readinessBadge, type ReadinessState } from '../lib/readiness';
import type { Theme } from '../lib/theme';
import type { Section } from '../routes';

export interface TopbarProps {
  section: Section;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  readiness: ReadinessState;
}

export function Topbar({
  section,
  sidebarOpen,
  onToggleSidebar,
  theme,
  onToggleTheme,
  readiness,
}: TopbarProps) {
  const status = readinessBadge(readiness);

  return (
    <header className="glass-surface topbar">
      <Button
        variant="icon"
        className="menu-button"
        aria-label={sidebarOpen ? 'Cerrar navegación' : 'Abrir navegación'}
        aria-expanded={sidebarOpen}
        onClick={onToggleSidebar}
      >
        <Menu size={16} aria-hidden="true" />
      </Button>

      <div className="topbar__breadcrumb" aria-label="Ubicación">
        <span>Workbench</span>
        <span aria-hidden="true">›</span>
        <strong>{section.label}</strong>
      </div>

      <div className="topbar__actions">
        <StatusBadge tone={status.tone} label={status.label} title={status.title} />
        <Button
          variant="icon"
          data-testid="theme-toggle"
          aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? (
            <Sun size={16} aria-hidden="true" />
          ) : (
            <Moon size={16} aria-hidden="true" />
          )}
        </Button>
      </div>
    </header>
  );
}
