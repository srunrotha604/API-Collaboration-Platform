import "./CommandPalette.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { useNavigation } from "../../contexts/NavigationContext";
import { useWorkspace } from "../../contexts/WorkspaceContext";
import { useCommandContext } from "../../contexts/CommandContext";
import { useAuth } from "../../app/providers/AuthProvider";
import { useRegisterShortcut } from "../../contexts/KeyboardShortcutsContext";
import type { AppCommand } from "../../lib/command.types";

// ── Helpers ────────────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<AppCommand["category"], string> = {
  navigation: "Navigation",
  workspace: "Workspace",
  collection: "Collection",
  request: "Request",
  application: "Application",
};

const CATEGORY_ORDER: AppCommand["category"][] = [
  "navigation",
  "workspace",
  "collection",
  "request",
  "application",
];

function matchesCommand(cmd: AppCommand, q: string): boolean {
  const lower = q.toLowerCase();
  if (cmd.label.toLowerCase().includes(lower)) return true;
  if (cmd.keywords?.some((k) => k.toLowerCase().includes(lower))) return true;
  return false;
}

// ── Props ──────────────────────────────────────────────────────────────────

interface CommandPaletteProps {
  onShowCreateWorkspace: () => void;
  sidebarHidden: boolean;
  onToggleSidebar: () => void;
}

// ── Main component ─────────────────────────────────────────────────────────

export function CommandPalette({
  onShowCreateWorkspace,
  sidebarHidden,
  onToggleSidebar,
}: CommandPaletteProps) {
  const { navigate, currentDestination } = useNavigation();
  const { selectedWorkspaceId } = useWorkspace();
  const { logout } = useAuth();
  const {
    activeCollectionId,
    activeCollectionName,
    requestCreateCollection,
  } = useCommandContext();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // ── Global keyboard shortcut (centralized) ────────────────────────────────

  useRegisterShortcut(
    {
      id: "command-palette",
      label: "Command Palette",
      description: "Open the command palette",
      keys: ["mod+shift+p"],
      category: "application",
      optional: true,
      execute: () => {
        setOpen((prev) => {
          if (prev) {
            setQuery("");
            return false;
          }
          setSelectedIndex(0);
          return true;
        });
      },
    },
    [],
  );

  // ── Focus input on open ───────────────────────────────────────────────────

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  // ── Build commands ────────────────────────────────────────────────────────

  const commands = useMemo<AppCommand[]>(() => {
    const hasWorkspace = !!selectedWorkspaceId;
    const hasCollection = !!activeCollectionId;

    return [
      // Navigation
      {
        id: "nav-workspace-overview",
        label: "Go to Workspace Overview",
        category: "navigation",
        keywords: ["home", "overview", "dashboard"],
        disabled: !hasWorkspace,
        description: hasWorkspace ? undefined : "No workspace selected",
        execute: () => navigate({ type: "workspace-overview" }),
      },
      {
        id: "nav-collection-explorer",
        label: "Open Collection Explorer",
        category: "navigation",
        keywords: ["collections", "browse", "explorer"],
        disabled: !hasWorkspace,
        description: hasWorkspace ? undefined : "No workspace selected",
        execute: () => navigate({ type: "collection-explorer" }),
      },
      {
        id: "nav-collection-analytics",
        label: "Open Collection Analytics",
        category: "collection",
        keywords: ["analytics", "stats", "metrics", "collection"],
        disabled: !hasCollection,
        description: hasCollection
          ? `Analytics for "${activeCollectionName}"`
          : "Open a collection first",
        execute: () => {
          if (activeCollectionId && activeCollectionName) {
            navigate({
              type: "collection-analytics",
              collectionId: activeCollectionId,
              collectionName: activeCollectionName,
            });
          }
        },
      },
      // Workspace
      {
        id: "workspace-create",
        label: "Create Workspace",
        category: "workspace",
        keywords: ["new workspace", "add workspace"],
        execute: onShowCreateWorkspace,
      },
      // Collection
      {
        id: "collection-create",
        label: "Create Collection",
        category: "collection",
        keywords: ["new collection", "add collection"],
        disabled: !hasWorkspace,
        description: hasWorkspace ? undefined : "Select a workspace first",
        execute: () => {
          if (!hasWorkspace) return;
          navigate({ type: "collection-explorer" });
          requestCreateCollection();
        },
      },
      // Application
      {
        id: "app-refresh",
        label: "Refresh Current View",
        category: "application",
        keywords: ["reload", "refresh", "reset"],
        execute: () => {
          // Re-navigate to current destination to trigger data reload
          const dest = currentDestination;
          navigate(dest);
        },
      },
      {
        id: "app-toggle-sidebar",
        label: sidebarHidden ? "Show Sidebar" : "Hide Sidebar",
        category: "application",
        keywords: ["sidebar", "panel", "toggle", "hide", "show"],
        execute: onToggleSidebar,
      },
      {
        id: "app-sign-out",
        label: "Sign Out",
        category: "application",
        keywords: ["logout", "sign out", "exit", "quit"],
        execute: () => void logout(),
      },
    ];
  }, [
    selectedWorkspaceId,
    activeCollectionId,
    activeCollectionName,
    sidebarHidden,
    navigate,
    currentDestination,
    onShowCreateWorkspace,
    onToggleSidebar,
    requestCreateCollection,
    logout,
  ]);

  // ── Filter + group ────────────────────────────────────────────────────────

  const filteredCommands = useMemo(() => {
    const q = query.trim();
    return q ? commands.filter((cmd) => matchesCommand(cmd, q)) : commands;
  }, [commands, query]);

  // All enabled commands first, then disabled
  const sortedCommands = useMemo(
    () => [
      ...filteredCommands.filter((c) => !c.disabled),
      ...filteredCommands.filter((c) => c.disabled),
    ],
    [filteredCommands],
  );

  const grouped = useMemo(() => {
    const map = new Map<AppCommand["category"], AppCommand[]>();
    for (const cmd of sortedCommands) {
      const bucket = map.get(cmd.category) ?? [];
      bucket.push(cmd);
      map.set(cmd.category, bucket);
    }
    // Return in canonical order, skipping empty categories
    return CATEGORY_ORDER.filter((cat) => map.has(cat)).map((cat) => ({
      category: cat,
      commands: map.get(cat)!,
    }));
  }, [sortedCommands]);

  // ── Keep selectedIndex in bounds ──────────────────────────────────────────

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // ── Scroll selected item into view ────────────────────────────────────────

  useEffect(() => {
    const item = listRef.current?.querySelector(
      `[data-index="${selectedIndex}"]`,
    ) as HTMLElement | null;
    item?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  // ── Keyboard navigation ───────────────────────────────────────────────────

  function onModalKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      close();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, sortedCommands.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const cmd = sortedCommands[selectedIndex];
      if (cmd && !cmd.disabled) executeCommand(cmd);
    }
  }

  function close() {
    setOpen(false);
    setQuery("");
    setSelectedIndex(0);
  }

  function executeCommand(cmd: AppCommand) {
    close();
    cmd.execute();
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (!open) return null;

  let flatIndex = 0;

  return (
    <div
      className="cp-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="cp-modal" onKeyDown={onModalKeyDown}>
        {/* Input */}
        <div className="cp-input-row">
          <svg className="cp-input-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="9 10 4 15 9 20" />
            <path d="M20 4v7a4 4 0 0 1-4 4H4" />
          </svg>
          <input
            ref={inputRef}
            className="cp-input"
            type="text"
            placeholder="Type a command…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              className="cp-clear-btn"
              onClick={() => { setQuery(""); inputRef.current?.focus(); }}
              aria-label="Clear"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Results */}
        <div className="cp-body">
          {sortedCommands.length === 0 ? (
            <div className="cp-empty">No commands match &ldquo;{query}&rdquo;</div>
          ) : (
            <ul ref={listRef} className="cp-list" role="listbox">
              {grouped.map(({ category, commands: cmds }) => (
                <li key={category} className="cp-group">
                  <div className="cp-group__label">{CATEGORY_LABELS[category]}</div>
                  <ul className="cp-group__items">
                    {cmds.map((cmd) => {
                      const idx = flatIndex++;
                      const isSelected = idx === selectedIndex;
                      return (
                        <li
                          key={cmd.id}
                          data-index={idx}
                          className={[
                            "cp-item",
                            isSelected ? "cp-item--selected" : "",
                            cmd.disabled ? "cp-item--disabled" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          role="option"
                          aria-selected={isSelected}
                          aria-disabled={cmd.disabled}
                          onClick={() => { if (!cmd.disabled) executeCommand(cmd); }}
                          onMouseEnter={() => setSelectedIndex(idx)}
                        >
                          <span className="cp-item__label">{cmd.label}</span>
                          <span className="cp-item__right">
                            {cmd.description && (
                              <span className="cp-item__desc">{cmd.description}</span>
                            )}
                            {cmd.shortcut && !cmd.disabled && (
                              <kbd className="cp-item__shortcut">{cmd.shortcut}</kbd>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="cp-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> execute</span>
          <span><kbd>Esc</kbd> close</span>
          <span className="cp-footer__shortcut">
            <kbd>{navigator.platform.includes("Mac") ? "⌘" : "Ctrl"}</kbd>
            <kbd>⇧</kbd>
            <kbd>P</kbd>
          </span>
        </div>
      </div>
    </div>
  );
}
