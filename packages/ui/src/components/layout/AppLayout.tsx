"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import "./AppLayout.css";

export interface AppLayoutProps {
  sidebar: ReactNode;
  children: ReactNode;
  header?: ReactNode;
  sidebarHidden?: boolean;
}

function HamburgerIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

export function AppLayout({
  sidebar,
  children,
  header,
  sidebarHidden,
}: AppLayoutProps) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  function handleSidebarClick(e: React.MouseEvent) {
    const target = e.target as HTMLElement;
    if (target.closest("button, a, [role='button'], [role='link']")) {
      setMobileSidebarOpen(false);
    }
  }

  return (
    <div className={`apihub-layout${sidebarHidden ? " apihub-layout--sidebar-hidden" : ""}`}>
      {mobileSidebarOpen && (
        <div
          className="apihub-layout__mobile-overlay"
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`apihub-layout__sidebar${mobileSidebarOpen ? " apihub-layout__sidebar--mobile-open" : ""}`}
        aria-label="Sidebar"
        onClick={handleSidebarClick}
      >
        {sidebar}
      </aside>

      <div className="apihub-layout__main">
        {header && (
          <header className="apihub-layout__header">
            <button
              type="button"
              className="apihub-layout__hamburger"
              onClick={() => setMobileSidebarOpen((v) => !v)}
              aria-label="Toggle navigation"
              aria-expanded={mobileSidebarOpen}
            >
              <HamburgerIcon />
            </button>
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
