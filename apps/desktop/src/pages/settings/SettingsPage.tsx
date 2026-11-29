import { useState, useEffect, useRef } from "react";
import "./SettingsPage.css";
import { AppearanceSettings } from "../../components/settings/AppearanceSettings";
import { EditorSettings } from "../../components/settings/EditorSettings";
import { RequestSettings } from "../../components/settings/RequestSettings";
import { GeneralSettings } from "../../components/settings/GeneralSettings";
import { KeyboardShortcutsSettings } from "../../components/settings/KeyboardShortcutsSettings";
import { DataRecoverySettings } from "../../components/settings/DataRecoverySettings";
import { PerformanceDiagnostics } from "../../components/settings/PerformanceDiagnostics";
import { AboutSettings } from "../../components/settings/AboutSettings";
import { UpdateSettings } from "../../components/settings/UpdateSettings";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";
import { useSettings } from "../../contexts/SettingsContext";
import { useNavigation } from "../../contexts/NavigationContext";
import {
  SETTINGS_NAV,
  searchSettingEntries,
  type SettingsSection,
} from "./settings-navigation";

// ── Icons ──────────────────────────────────────────────────────────────────

function AppearanceIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><path d="M12 2a7 7 0 1 0 10 10"/>
    </svg>
  );
}

function EditorIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/>
      <line x1="12" y1="4" x2="12" y2="20"/>
    </svg>
  );
}

function RequestsIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14"/><polyline points="12 5 19 12 12 19"/>
    </svg>
  );
}

function GeneralIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  );
}

function ShortcutsIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="6" width="20" height="12" rx="2"/>
      <path d="M6 10h1m3 0h1m3 0h1M6 14h12"/>
    </svg>
  );
}

function DataRecoveryIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}

function PerformanceIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
    </svg>
  );
}

function UpdatesIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/>
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
    </svg>
  );
}

function AboutIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/>
      <line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

function BackIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6"/>
    </svg>
  );
}

// ── Section icon map ───────────────────────────────────────────────────────

const SECTION_ICONS: Record<SettingsSection, () => React.ReactElement> = {
  appearance: AppearanceIcon,
  editor: EditorIcon,
  requests: RequestsIcon,
  general: GeneralIcon,
  "keyboard-shortcuts": ShortcutsIcon,
  "data-recovery": DataRecoveryIcon,
  performance: PerformanceIcon,
  updates: UpdatesIcon,
  about: AboutIcon,
};

// ── Section content map ────────────────────────────────────────────────────

function SectionContent({ section }: { section: SettingsSection }) {
  switch (section) {
    case "appearance":        return <AppearanceSettings />;
    case "editor":            return <EditorSettings />;
    case "requests":          return <RequestSettings />;
    case "general":           return <GeneralSettings />;
    case "keyboard-shortcuts":return <KeyboardShortcutsSettings />;
    case "data-recovery":     return <DataRecoverySettings />;
    case "performance":       return <PerformanceDiagnostics />;
    case "updates":           return <UpdateSettings />;
    case "about":             return <AboutSettings />;
  }
}

// ── Main page ──────────────────────────────────────────────────────────────

interface SettingsPageProps {
  initialSection?: SettingsSection;
}

export function SettingsPage({ initialSection = "appearance" }: SettingsPageProps) {
  const { resetSettings } = useSettings();
  const { goBack, canGoBack } = useNavigation();

  const [activeSection, setActiveSection] = useState<SettingsSection>(initialSection);
  const [query, setQuery] = useState("");
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut: Escape clears search
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && query) {
        e.preventDefault();
        setQuery("");
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [query]);

  const searchResults = query.trim() ? searchSettingEntries(query) : [];
  const isSearching = query.trim().length > 0;

  function handleReset() {
    resetSettings();
    setShowResetDialog(false);
    setResetDone(true);
    setTimeout(() => setResetDone(false), 2500);
  }

  function handleSearchResultClick(section: SettingsSection) {
    setActiveSection(section);
    setQuery("");
  }

  // Build the destination that takes the user back — workspace-overview if no history
  function handleBack() {
    goBack();
  }

  return (
    <div className="settings-page">
      {/* ── Sidebar ───────────────────────────────────────────────────────── */}
      <aside className="settings-page__sidebar">
        <div className="settings-page__sidebar-header">
          {canGoBack && (
            <button
              type="button"
              className="settings-page__back-btn"
              onClick={handleBack}
              aria-label="Go back"
            >
              <BackIcon />
              Back
            </button>
          )}
          <h1 className="settings-page__sidebar-title">Settings</h1>
        </div>

        {/* Search */}
        <div className="settings-page__search-wrap">
          <span className="settings-page__search-icon" aria-hidden="true">
            <SearchIcon />
          </span>
          <input
            ref={searchRef}
            type="search"
            className="settings-page__search"
            placeholder="Search settings…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search settings"
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        {/* Nav items */}
        <nav className="settings-page__nav" aria-label="Settings sections">
          {SETTINGS_NAV.map(({ section, label }) => {
            const Icon = SECTION_ICONS[section];
            return (
              <button
                key={section}
                type="button"
                className={[
                  "settings-page__nav-item",
                  activeSection === section && !isSearching
                    ? "settings-page__nav-item--active"
                    : "",
                ].filter(Boolean).join(" ")}
                aria-current={activeSection === section && !isSearching ? "page" : undefined}
                onClick={() => { setActiveSection(section); setQuery(""); }}
              >
                <span className="settings-page__nav-icon"><Icon /></span>
                {label}
              </button>
            );
          })}
        </nav>

        {/* Reset */}
        <div className="settings-page__sidebar-footer">
          {resetDone && (
            <p className="settings-page__reset-success">Settings reset to defaults.</p>
          )}
          <button
            type="button"
            className="settings-page__reset-btn"
            onClick={() => setShowResetDialog(true)}
          >
            Reset all settings…
          </button>
        </div>
      </aside>

      {/* ── Content ───────────────────────────────────────────────────────── */}
      <main className="settings-page__content">
        {isSearching ? (
          <div className="settings-page__search-results">
            <p className="settings-page__search-heading">
              {searchResults.length === 0
                ? `No settings matching "${query}"`
                : `${searchResults.length} result${searchResults.length === 1 ? "" : "s"} for "${query}"`}
            </p>
            {searchResults.length > 0 && (
              <ul className="settings-page__result-list">
                {searchResults.map((entry) => {
                  const nav = SETTINGS_NAV.find((n) => n.section === entry.section)!;
                  const Icon = SECTION_ICONS[entry.section];
                  return (
                    <li key={`${entry.section}-${entry.name}`}>
                      <button
                        type="button"
                        className="settings-page__result-item"
                        onClick={() => handleSearchResultClick(entry.section)}
                      >
                        <span className="settings-page__result-icon"><Icon /></span>
                        <span className="settings-page__result-text">
                          <span className="settings-page__result-name">{entry.name}</span>
                          <span className="settings-page__result-section">{nav.label}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <SectionContent section={activeSection} />
        )}
      </main>

      {/* ── Reset dialog ──────────────────────────────────────────────────── */}
      {showResetDialog && (
        <ConfirmDialog
          title="Reset all settings?"
          description="This restores all appearance, editor, request, and general settings to their defaults. Your workspaces, collections, and authentication are not affected."
          confirmLabel="Reset settings"
          onConfirm={handleReset}
          onCancel={() => setShowResetDialog(false)}
        />
      )}
    </div>
  );
}
