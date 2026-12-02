"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import "./GlobalSearchDialog.css";
import type { WorkspaceListItem } from "@apihub/api-client";
import type { WorkspaceSection } from "@apihub/ui";
import {
  runGlobalSearch,
  type SearchResult,
  type SearchResultGroup,
} from "@/lib/search/global-search.service";

// ── Icons ─────────────────────────────────────────────────────────────────

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}

function WorkspaceIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
    </svg>
  );
}

function CollectionIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
    </svg>
  );
}

function RequestIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14"/><polyline points="12 5 19 12 12 19"/>
    </svg>
  );
}

// ── Highlight matching text ───────────────────────────────────────────────

function Highlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;

  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return <>{text}</>;

  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

// ── Result row ────────────────────────────────────────────────────────────

function ResultRow({
  result,
  query,
  focused,
  onSelect,
}: {
  result: SearchResult;
  query: string;
  focused: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: "nearest" });
  }, [focused]);

  return (
    <button
      ref={ref}
      type="button"
      className={["gs-result", focused ? "gs-result--focused" : ""].filter(Boolean).join(" ")}
      onClick={onSelect}
      tabIndex={-1}
    >
      <span className={`gs-result__icon gs-result__icon--${result.type}`}>
        {result.type === "workspace"  && <WorkspaceIcon />}
        {result.type === "collection" && <CollectionIcon />}
        {result.type === "request"    && <RequestIcon />}
      </span>

      <span className="gs-result__body">
        <span className="gs-result__title">
          <Highlight text={result.title} query={query} />
        </span>
        {result.subtitle && (
          <span className="gs-result__subtitle">{result.subtitle}</span>
        )}
      </span>

      <span className="gs-result__context">
        {result.method && (
          <span className={`gs-method gs-method--${result.method}`}>{result.method}</span>
        )}
      </span>
    </button>
  );
}

// ── Main dialog ───────────────────────────────────────────────────────────

interface GlobalSearchDialogProps {
  onClose: () => void;
  workspaces: WorkspaceListItem[];
  selectedWorkspaceId: string | null;
  onSelectWorkspace: (id: string) => void;
  onNavigate: (section: WorkspaceSection) => void;
}

export function GlobalSearchDialog({
  onClose,
  workspaces,
  selectedWorkspaceId,
  onSelectWorkspace,
  onNavigate,
}: GlobalSearchDialogProps) {
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<SearchResultGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Focus input on mount
  useEffect(() => { inputRef.current?.focus(); }, []);

  // Flatten results for keyboard nav
  const flatResults = groups.flatMap((g) => g.results);

  // Reset focus index when results change
  useEffect(() => { setFocusedIndex(0); }, [groups]);

  // Run search with debounce
  const runSearch = useCallback((q: string) => {
    // Cancel any pending debounce
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!q.trim()) {
      abortRef.current?.abort();
      setGroups([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    debounceRef.current = setTimeout(async () => {
      // Abort previous in-flight request
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const results = await runGlobalSearch(q, {
          workspaces,
          selectedWorkspaceId,
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setGroups(results);
          setLoading(false);
        }
      } catch {
        if (!controller.signal.aborted) {
          setGroups([]);
          setLoading(false);
        }
      }
    }, 300);
  }, [workspaces, selectedWorkspaceId]);

  useEffect(() => {
    runSearch(query);
    return () => { debounceRef.current && clearTimeout(debounceRef.current); };
  }, [query, runSearch]);

  // Cleanup on unmount
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  function handleSelect(result: SearchResult) {
    // Switch workspace if needed
    if (result.workspaceId !== selectedWorkspaceId) {
      onSelectWorkspace(result.workspaceId);
    }

    // Navigate to the appropriate section
    if (result.type === "workspace") {
      onNavigate("overview");
    } else if (result.type === "collection") {
      onNavigate("collections");
    } else if (result.type === "request") {
      onNavigate("collections");
    }

    onClose();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((i) => Math.min(i + 1, flatResults.length - 1));
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((i) => Math.max(i - 1, 0));
      return;
    }

    if (e.key === "Enter" && flatResults.length > 0) {
      e.preventDefault();
      handleSelect(flatResults[focusedIndex]);
    }
  }

  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === overlayRef.current) onClose();
  }

  const hasQuery = query.trim().length > 0;
  const hasResults = groups.length > 0;

  let resultIndex = 0;

  return (
    <div
      ref={overlayRef}
      className="gs-overlay"
      onClick={handleOverlayClick}
      aria-label="Global search"
    >
      <div
        className="gs-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Search APIHub"
        onKeyDown={handleKeyDown}
      >
        {/* Input row */}
        <div className="gs-input-row">
          <span className="gs-input-icon" aria-hidden="true"><SearchIcon /></span>
          <input
            ref={inputRef}
            type="search"
            className="gs-input"
            placeholder="Search workspaces, collections, requests…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search"
            autoComplete="off"
            spellCheck={false}
          />
          {hasQuery && (
            <button
              type="button"
              className="gs-clear-btn"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <ClearIcon />
            </button>
          )}
        </div>

        {/* Results */}
        <div className="gs-results" role="listbox" aria-label="Search results">
          {loading && (
            <div className="gs-loading">
              <span className="gs-spinner" aria-hidden="true" />
              Searching…
            </div>
          )}

          {!loading && hasQuery && !hasResults && (
            <div className="gs-empty">
              <p className="gs-empty__title">No results for &ldquo;{query}&rdquo;</p>
              <p className="gs-empty__sub">
                {selectedWorkspaceId
                  ? "Try a different keyword. Collections and requests are searched in the active workspace."
                  : "Select a workspace to search collections and requests."}
              </p>
            </div>
          )}

          {!loading && !hasQuery && (
            <div className="gs-prompt">
              <span className="gs-prompt__hint">
                <SearchIcon /> Type to search workspaces, collections, and API requests
              </span>
              {selectedWorkspaceId && (
                <span className="gs-prompt__hint" style={{ fontSize: "12px", color: "var(--text-muted, #94a3b8)", paddingLeft: "22px" }}>
                  Collections and requests are scoped to the active workspace
                </span>
              )}
            </div>
          )}

          {!loading && hasResults && groups.map((group) => (
            <div key={group.type} className="gs-group">
              <div className="gs-group__label">{group.label}</div>
              {group.results.map((result) => {
                const idx = resultIndex++;
                return (
                  <ResultRow
                    key={`${result.type}-${result.id}`}
                    result={result}
                    query={query}
                    focused={focusedIndex === idx}
                    onSelect={() => handleSelect(result)}
                  />
                );
              })}
            </div>
          ))}
        </div>

        {/* Footer hints */}
        {hasResults && (
          <div className="gs-footer" aria-hidden="true">
            <span className="gs-footer__hint">
              <span className="gs-kbd">↑↓</span> navigate
            </span>
            <span className="gs-footer__hint">
              <span className="gs-kbd">↵</span> open
            </span>
            <span className="gs-footer__hint">
              <span className="gs-kbd">esc</span> close
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
