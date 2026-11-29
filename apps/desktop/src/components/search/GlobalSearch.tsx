import "./GlobalSearch.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Collection, CollectionFolder } from "@apihub/types";
import { collectionService, requestService } from "../../lib/api";
import { useWorkspace } from "../../contexts/WorkspaceContext";
import { useNavigation } from "../../contexts/NavigationContext";
import { useRegisterShortcut } from "../../contexts/KeyboardShortcutsContext";
import type { GlobalSearchResult } from "../../lib/global-search.types";

// ── Helpers ────────────────────────────────────────────────────────────────

function flattenFolders(
  folders: CollectionFolder[],
  acc: CollectionFolder[] = [],
): CollectionFolder[] {
  for (const f of folders) {
    acc.push(f);
    if (f.children) flattenFolders(f.children, acc);
  }
  return acc;
}

function matches(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.toLowerCase());
}

const METHOD_COLORS: Record<string, string> = {
  GET: "#22c55e",
  POST: "#3b82f6",
  PUT: "#f59e0b",
  PATCH: "#8b5cf6",
  DELETE: "#ef4444",
  HEAD: "#6b7280",
  OPTIONS: "#6b7280",
};

// ── Cache types ────────────────────────────────────────────────────────────

interface SearchCache {
  collections: Map<string, Collection[]>; // workspaceId → collections
  folders: Map<string, CollectionFolder[]>; // collectionId → flat folders
  requests: Map<string, { id: string; name: string; method: string; url: string }[]>; // collectionId → requests
}

// ── Result icon components ─────────────────────────────────────────────────

function WorkspaceIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" />
      <rect x="14" y="3" width="7" height="7" />
      <rect x="14" y="14" width="7" height="7" />
      <rect x="3" y="14" width="7" height="7" />
    </svg>
  );
}

function CollectionIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function FolderIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
      <line x1="12" y1="11" x2="12" y2="17" />
      <line x1="9" y1="14" x2="15" y2="14" />
    </svg>
  );
}

function RequestIcon({ method }: { method: string }) {
  return (
    <span
      className="gs-result__method"
      style={{ color: METHOD_COLORS[method] ?? "#6b7280" }}
    >
      {method}
    </span>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export function GlobalSearch() {
  const { workspaces, setSelectedWorkspaceId, selectedWorkspaceId } = useWorkspace();
  const { navigate } = useNavigation();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const cacheRef = useRef<SearchCache>({
    collections: new Map(),
    folders: new Map(),
    requests: new Map(),
  });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Open / close ──────────────────────────────────────────────────────────

  const closeSearch = useCallback(() => {
    setOpen(false);
    setQuery("");
    setResults([]);
  }, []);

  // ── Global keyboard shortcut (centralized) ────────────────────────────────

  useRegisterShortcut(
    {
      id: "global-search",
      label: "Global Search",
      description: "Search workspaces, collections, folders and requests",
      keys: ["mod+k"],
      category: "search",
      optional: true,
      execute: () => {
        setOpen((prev) => {
          if (prev) {
            setQuery("");
            setResults([]);
            return false;
          }
          setSelectedIndex(0);
          return true;
        });
      },
    },
    [],
  );

  // ── Focus input when opened ───────────────────────────────────────────────

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  // ── Search logic ──────────────────────────────────────────────────────────

  const runSearch = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!trimmed) {
        setResults([]);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const cache = cacheRef.current;
        const found: GlobalSearchResult[] = [];

        // 1. Workspaces (from context — no fetch needed)
        for (const ws of workspaces) {
          if (matches(ws.name, trimmed)) {
            found.push({ type: "workspace", id: ws.id, title: ws.name, subtitle: ws.slug });
          }
        }

        // 2. Collections + Folders (fetch per workspace, cached)
        await Promise.all(
          workspaces.map(async (ws) => {
            if (!cache.collections.has(ws.id)) {
              const cols = await collectionService.list(ws.id);
              cache.collections.set(ws.id, cols);
            }
            const collections = cache.collections.get(ws.id) ?? [];

            for (const col of collections) {
              if (matches(col.name, trimmed)) {
                found.push({
                  type: "collection",
                  id: col.id,
                  title: col.name,
                  subtitle: ws.name,
                  workspaceId: ws.id,
                });
              }

              // Folders from tree (cached per collection)
              if (!cache.folders.has(col.id)) {
                try {
                  const tree = await collectionService.getFolders(ws.id, col.id);
                  cache.folders.set(col.id, flattenFolders(tree));
                } catch {
                  cache.folders.set(col.id, []);
                }
              }
              const folders = cache.folders.get(col.id) ?? [];
              for (const folder of folders) {
                if (matches(folder.name, trimmed)) {
                  found.push({
                    type: "folder",
                    id: folder.id,
                    title: folder.name,
                    subtitle: `${ws.name} / ${col.name}`,
                    collectionId: col.id,
                    workspaceId: ws.id,
                  });
                }
              }
            }
          }),
        );

        // 3. Requests — only the currently selected workspace to avoid heavy fetching
        if (selectedWorkspaceId) {
          const cols = cache.collections.get(selectedWorkspaceId) ?? [];
          await Promise.all(
            cols.map(async (col) => {
              if (!cache.requests.has(col.id)) {
                try {
                  const reqs = await requestService.listRoot(selectedWorkspaceId, col.id);
                  cache.requests.set(col.id, reqs.map((r) => ({
                    id: r.id,
                    name: r.name,
                    method: r.method,
                    url: r.url,
                  })));
                } catch {
                  cache.requests.set(col.id, []);
                }
              }
              const reqs = cache.requests.get(col.id) ?? [];
              for (const req of reqs) {
                if (matches(req.name, trimmed) || matches(req.url, trimmed)) {
                  found.push({
                    type: "request",
                    id: req.id,
                    title: req.name,
                    subtitle: req.url,
                    collectionId: col.id,
                    workspaceId: selectedWorkspaceId,
                    method: req.method,
                  });
                }
              }
            }),
          );
        }

        setResults(found);
        setSelectedIndex(0);
      } catch {
        // silently ignore search errors
      } finally {
        setLoading(false);
      }
    },
    [workspaces, selectedWorkspaceId],
  );

  // ── Debounced query effect ────────────────────────────────────────────────

  useEffect(() => {
    if (!open) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    debounceRef.current = setTimeout(() => {
      void runSearch(query);
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, open, runSearch]);

  // Clear cache when workspaces change so stale data is not served
  useEffect(() => {
    cacheRef.current = {
      collections: new Map(),
      folders: new Map(),
      requests: new Map(),
    };
  }, [workspaces]);

  // ── Keyboard navigation inside the modal ─────────────────────────────────

  function onModalKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      closeSearch();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const result = results[selectedIndex];
      if (result) selectResult(result);
    }
  }

  // ── Scroll selected item into view ────────────────────────────────────────

  useEffect(() => {
    const item = listRef.current?.children[selectedIndex] as HTMLElement | undefined;
    item?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  // ── Navigation ────────────────────────────────────────────────────────────

  function selectResult(result: GlobalSearchResult) {
    closeSearch();

    switch (result.type) {
      case "workspace":
        setSelectedWorkspaceId(result.id);
        navigate({ type: "workspace-overview" });
        break;

      case "collection":
        setSelectedWorkspaceId(result.workspaceId);
        navigate({ type: "collection-explorer" });
        break;

      case "folder":
        setSelectedWorkspaceId(result.workspaceId);
        navigate({ type: "collection-explorer" });
        break;

      case "request":
        setSelectedWorkspaceId(result.workspaceId);
        navigate({ type: "request-editor", collectionId: result.collectionId, requestId: result.id });
        break;
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  if (!open) return null;

  return (
    <div
      className="gs-overlay"
      onClick={(e) => { if (e.target === e.currentTarget) closeSearch(); }}
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
    >
      <div className="gs-modal" onKeyDown={onModalKeyDown}>
        {/* Search input */}
        <div className="gs-input-row">
          <svg className="gs-input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            className="gs-input"
            type="text"
            placeholder="Search workspaces, collections, folders, requests…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              className="gs-clear-btn"
              onClick={() => { setQuery(""); inputRef.current?.focus(); }}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
          <kbd className="gs-esc-hint">Esc</kbd>
        </div>

        {/* Results */}
        <div className="gs-body">
          {loading && (
            <div className="gs-status">
              <span className="gs-spinner" aria-hidden="true" />
              Searching…
            </div>
          )}

          {!loading && query.trim() && results.length === 0 && (
            <div className="gs-status gs-status--empty">
              No results for &ldquo;{query}&rdquo;
            </div>
          )}

          {!loading && !query.trim() && (
            <div className="gs-status gs-status--hint">
              Type to search across workspaces, collections, folders, and requests.
            </div>
          )}

          {results.length > 0 && (
            <ul
              ref={listRef}
              className="gs-results"
              role="listbox"
              aria-label="Search results"
            >
              {results.map((result, idx) => (
                <li
                  key={`${result.type}-${result.id}`}
                  className={`gs-result${idx === selectedIndex ? " gs-result--selected" : ""}`}
                  role="option"
                  aria-selected={idx === selectedIndex}
                  onClick={() => selectResult(result)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                >
                  <span className="gs-result__icon">
                    {result.type === "workspace" && <WorkspaceIcon />}
                    {result.type === "collection" && <CollectionIcon />}
                    {result.type === "folder" && <FolderIcon />}
                    {result.type === "request" && <RequestIcon method={result.method} />}
                  </span>
                  <span className="gs-result__text">
                    <span className="gs-result__title">{result.title}</span>
                    {result.subtitle && (
                      <span className="gs-result__subtitle">{result.subtitle}</span>
                    )}
                  </span>
                  <span className="gs-result__type">{result.type}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer hint */}
        <div className="gs-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
