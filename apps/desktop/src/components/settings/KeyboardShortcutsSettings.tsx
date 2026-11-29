import "./KeyboardShortcutsSettings.css";
import { useKeyboardShortcuts } from "../../contexts/KeyboardShortcutsContext";
import {
  detectConflicts,
  formatComboForDisplay,
  getActiveCombos,
} from "../../lib/keyboard-shortcuts";

const CATEGORY_ORDER = [
  "navigation",
  "search",
  "requests",
  "workspace",
  "application",
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  navigation: "Navigation",
  search: "Search",
  requests: "Requests",
  workspace: "Workspace",
  application: "Application",
};

function LockIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-label="Required shortcut"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function KeyboardShortcutsSettings() {
  const { shortcuts, setEnabled } = useKeyboardShortcuts();

  const conflictMap = detectConflicts(
    shortcuts.map((s) => ({ ...s, execute: () => {} })),
  );
  const hasConflicts = conflictMap.size > 0;

  const categorized = CATEGORY_ORDER.map((cat) => ({
    id: cat,
    label: CATEGORY_LABELS[cat] ?? cat,
    items: shortcuts.filter((s) => s.category === cat),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="kss">
      <h2 className="kss__title">Keyboard Shortcuts</h2>

      {hasConflicts && (
        <div className="kss__conflict-banner" role="alert">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>
            Conflicting shortcuts detected. Disable one to resolve:{" "}
            {Array.from(conflictMap.entries())
              .map(([combo, ids]) => `"${combo}" (${ids.join(", ")})`)
              .join("; ")}
          </span>
        </div>
      )}

      {categorized.map((group) => (
        <section key={group.id} className="kss__category">
          <h3 className="kss__category-heading">{group.label}</h3>
          <ul className="kss__list">
            {group.items.map((shortcut) => {
              const isEnabled = shortcut.enabled !== false;
              const combos = getActiveCombos({
                ...shortcut,
                execute: () => {},
              });

              return (
                <li
                  key={shortcut.id}
                  className={[
                    "kss__item",
                    !isEnabled ? "kss__item--disabled" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <span className="kss__item-label">
                    {shortcut.label}
                    {shortcut.description && (
                      <span className="kss__item-desc">
                        {shortcut.description}
                      </span>
                    )}
                  </span>

                  <span className="kss__item-keys" aria-label="Key combination">
                    {combos.flatMap((combo, ci) => {
                      const parts = combo
                        .split("+")
                        .map((part) => formatComboForDisplay(part));
                      return parts.map((p, pi) => (
                        <kbd
                          key={`${ci}-${pi}`}
                          className="kss__key"
                        >
                          {p}
                        </kbd>
                      ));
                    })}
                  </span>

                  {shortcut.optional ? (
                    <input
                      type="checkbox"
                      className="kss__toggle"
                      checked={isEnabled}
                      onChange={(e) =>
                        setEnabled(shortcut.id, e.target.checked)
                      }
                      aria-label={`${isEnabled ? "Disable" : "Enable"} ${shortcut.label}`}
                      title={isEnabled ? "Click to disable" : "Click to enable"}
                    />
                  ) : (
                    <span className="kss__lock-icon" title="Required shortcut">
                      <LockIcon />
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
