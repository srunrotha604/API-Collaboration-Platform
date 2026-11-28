import type { ReactNode } from "react";
import "./AppLayout.css";

export interface AppLayoutProps {
  sidebar: ReactNode;
  children: ReactNode;
  header?: ReactNode;
}

export function AppLayout({
  sidebar,
  children,
  header,
}: AppLayoutProps) {
  return (
    <div className="apihub-layout">
      <aside className="apihub-layout__sidebar">
        {sidebar}
      </aside>

      <div className="apihub-layout__main">
        {header && (
          <header className="apihub-layout__header">
            {header}
          </header>
        )}

        <main className="apihub-layout__content">
          {children}
        </main>
      </div>
    </div>
  );
}
