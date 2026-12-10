import type { ReactNode } from 'react';
import { PageField } from './PageField';

export interface AppShellProps {
  topbar: ReactNode;
  sidebar: ReactNode;
  backdrop?: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}

export function AppShell({ topbar, sidebar, backdrop, footer, children }: AppShellProps) {
  return (
    <div className="shell">
      <PageField />
      <div className="shell__inner">
        {topbar}
        <div className="shell__body">
          {sidebar}
          <main className="glass-surface shell__main" id="main-content" tabIndex={-1}>
            <div className="shell__content">{children}</div>
            <footer className="footer">{footer}</footer>
          </main>
        </div>
      </div>
      {backdrop}
    </div>
  );
}
