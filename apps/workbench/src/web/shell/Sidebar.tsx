import { cn } from '../lib/cn';
import { sections, type SectionId } from '../routes';

export interface SidebarProps {
  active: SectionId;
  collapsed: boolean;
  open: boolean;
  onNavigate: (id: SectionId) => void;
  onClose: () => void;
}

export function Sidebar({ active, collapsed, open, onNavigate, onClose }: SidebarProps) {
  return (
    <aside
      className="glass-surface sidebar"
      data-collapsed={collapsed}
      data-open={open}
      aria-label="Navegación principal"
    >
      <div className="sidebar__brand">
        <span className="sidebar__brand-dot" aria-hidden="true" />
        <span className="sidebar__brand-label">Mailpit Workbench</span>
      </div>

      <nav className="nav-section" aria-label="Secciones">
        <span className="nav-section__label">Workspace</span>
        {sections.map((section) => {
          const Icon = section.icon;
          const isActive = section.id === active;

          return (
            <a
              key={section.id}
              href={`#/${section.id}`}
              className={cn('nav-item', isActive && 'nav-item--active')}
              aria-current={isActive ? 'page' : undefined}
              title={section.description}
              onClick={(event) => {
                event.preventDefault();
                onNavigate(section.id);
                onClose();
              }}
            >
              <span className="nav-item__icon">
                <Icon size={16} aria-hidden="true" />
              </span>
              <span className="nav-item__label">{section.label}</span>
              <span className="nav-badge">{section.slice}</span>
            </a>
          );
        })}
      </nav>

      {/* Product footer links (Settings) land with the S3.0 routes. */}
      <div className="sidebar__footer" />
    </aside>
  );
}
