import type { ReactNode } from "react";
import "./AppLayout.css";

export interface AppLayoutProps {
  sidebar: ReactNode;
  children: ReactNode;
  header?: ReactNode;
  sidebarHidden?: boolean;
}

export function AppLayout({
  sidebar,
  children,
  header,
  sidebarHidden,
}: AppLayoutProps) {
  return (
    <div className={`apihub-layout${sidebarHidden ? " apihub-layout--sidebar-hidden" : ""}`}>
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
