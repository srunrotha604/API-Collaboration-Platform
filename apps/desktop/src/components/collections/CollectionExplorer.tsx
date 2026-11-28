import "./CollectionExplorer.css";
import { useEffect, useRef, useState } from "react";
import type { ApiRequestListItem, Collection, CollectionFolder, HttpMethod } from "@apihub/types";
import { collectionService, requestService } from "../../lib/api";
import { FolderTree } from "./FolderTree";
import { RequestList } from "./RequestList";
import { RequestEditor } from "../requests/RequestEditor";

// ── Inline folder/collection creation form ─────────────────────────────────

interface InlineFormProps {
  placeholder: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
}

function InlineForm({ placeholder, onSubmit, onCancel }: InlineFormProps) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit(trimmed);
    } catch {
      setError("Unable to create. Please try again.");
      setSaving(false);
    }
  }

  return (
    <div>
      <form className="ce__inline-form" onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          className="ce__inline-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}
          placeholder={placeholder}
          maxLength={100}
          disabled={saving}
        />
        <button type="submit" className="ce__inline-save" disabled={saving || !name.trim()}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" className="ce__inline-cancel" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </form>
      {error && <p className="ce__inline-error" role="alert">{error}</p>}
    </div>
  );
}

// ── New request creation form ──────────────────────────────────────────────

const HTTP_METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

interface NewRequestFormProps {
  onSubmit: (name: string, method: HttpMethod, url: string) => Promise<void>;
  onCancel: () => void;
}

function NewRequestForm({ onSubmit, onCancel }: NewRequestFormProps) {
  const [name, setName] = useState("");
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    if (!trimmedName || !trimmedUrl) return;
    setSaving(true);
    setError(null);
    try {
      await onSubmit(trimmedName, method, trimmedUrl);
    } catch {
      setError("Unable to create request. Please try again.");
      setSaving(false);
    }
  }

  const canSubmit = name.trim() !== "" && url.trim() !== "";

  return (
    <div className="ce__new-request-form">
      <form onSubmit={handleSubmit}>
        <div className="ce__new-request-row">
          <select
            className={`ce__new-request-method ce__new-request-method--${method.toLowerCase()}`}
            value={method}
            onChange={(e) => setMethod(e.target.value as HttpMethod)}
            disabled={saving}
          >
            {HTTP_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <input
            ref={inputRef}
            className="ce__inline-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}
            placeholder="Request name…"
            maxLength={150}
            disabled={saving}
          />
        </div>
        <input
          className="ce__inline-input ce__new-request-url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}
          placeholder="https://api.example.com/endpoint"
          maxLength={4000}
          disabled={saving}
        />
        <div className="ce__new-request-actions">
          <button type="submit" className="ce__inline-save" disabled={saving || !canSubmit}>
            {saving ? "Creating…" : "Create"}
          </button>
          <button type="button" className="ce__inline-cancel" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        </div>
      </form>
      {error && <p className="ce__inline-error" role="alert">{error}</p>}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

interface Props {
  workspaceId: string;
}

type RequestContext =
  | { type: "collection"; collectionId: string }
  | { type: "folder"; collectionId: string; folderId: string };

export function CollectionExplorer({ workspaceId }: Props) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [folders, setFolders] = useState<Record<string, CollectionFolder[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [creatingFolderFor, setCreatingFolderFor] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<CollectionFolder | null>(null);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [requests, setRequests] = useState<ApiRequestListItem[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<ApiRequestListItem | null>(null);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [creatingRequest, setCreatingRequest] = useState(false);

  useEffect(() => {
    setCollections([]);
    setFolders({});
    setSelectedCollection(null);
    setSelectedFolder(null);
    setRequests([]);
    setSelectedRequest(null);
    setError(null);
    setCreatingRequest(false);

    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const result = await collectionService.list(workspaceId);
        if (!cancelled) setCollections(result);
      } catch {
        if (!cancelled) setError("Unable to load collections.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [workspaceId]);

  async function loadRequests(ctx: RequestContext) {
    setLoadingRequests(true);
    setSelectedRequest(null);
    setRequests([]);
    try {
      const result =
        ctx.type === "collection"
          ? await requestService.listRoot(workspaceId, ctx.collectionId)
          : await requestService.listByFolder(workspaceId, ctx.collectionId, ctx.folderId);
      setRequests(result);
    } catch {
      setError("Unable to load requests.");
    } finally {
      setLoadingRequests(false);
    }
  }

  async function toggleCollection(collectionId: string) {
    if (folders[collectionId] !== undefined) {
      setFolders((cur) => { const next = { ...cur }; delete next[collectionId]; return next; });
      if (selectedCollection === collectionId) { setSelectedCollection(null); setRequests([]); }
      return;
    }

    setSelectedCollection(collectionId);
    setSelectedFolder(null);
    setCreatingRequest(false);

    const [tree] = await Promise.all([
      collectionService.getFolders(workspaceId, collectionId).catch(() => {
        setError("Unable to load folders.");
        return [] as CollectionFolder[];
      }),
      loadRequests({ type: "collection", collectionId }),
    ]);

    setFolders((cur) => ({ ...cur, [collectionId]: tree }));
  }

  async function handleCreateCollection(name: string) {
    const created = await collectionService.create(workspaceId, { name });
    setCollections((cur) => [...cur, created]);
    setCreatingCollection(false);
  }

  async function handleCreateFolder(collectionId: string, name: string) {
    const created = await collectionService.createFolder(workspaceId, collectionId, { name });
    setFolders((cur) => ({
      ...cur,
      [collectionId]: [...(cur[collectionId] ?? []), { ...created, children: [] }],
    }));
    setCreatingFolderFor(null);
  }

  async function handleFolderSelect(folder: CollectionFolder) {
    setSelectedFolder(folder);
    setSelectedCollection(null);
    setCreatingRequest(false);
    await loadRequests({ type: "folder", collectionId: folder.collectionId, folderId: folder.id });
  }

  async function handleCreateRequest(name: string, method: HttpMethod, url: string) {
    const collectionId = selectedFolder?.collectionId ?? selectedCollection;
    if (!collectionId) return;

    const folderId = selectedFolder?.id ?? null;

    const created = await requestService.create(workspaceId, collectionId, {
      name,
      method,
      url,
      folderId,
      isDeprecated: false,
    });

    setRequests((cur) => [...cur, created]);
    setSelectedRequest(created);
    setCreatingRequest(false);
  }

  // Derive context label for the request panel header
  const requestPanelLabel = selectedFolder
    ? selectedFolder.name
    : collections.find((c) => c.id === selectedCollection)?.name ?? "";

  const hasRequestContext = selectedCollection !== null || selectedFolder !== null;

  return (
    <div className="ce-workspace">
      {/* ── Sidebar ── */}
      <div className="ce-workspace__sidebar">
        <div className="ce">
          <div className="ce__header">
            <h2 className="ce__title">Collections</h2>
            <button
              type="button"
              className="ce__new-btn"
              onClick={() => { setCreatingCollection(true); setCreatingFolderFor(null); }}
            >
              + New
            </button>
          </div>

          <div className="ce__body">
            {error && (
              <div className="ce__error" role="alert">
                <span className="ce__error-icon">⚠</span>
                {error}
              </div>
            )}

            {creatingCollection && (
              <InlineForm
                placeholder="Collection name…"
                onSubmit={handleCreateCollection}
                onCancel={() => setCreatingCollection(false)}
              />
            )}

            {loading && (
              <div className="ce__loading">
                <span className="ce__spinner" />
                Loading collections…
              </div>
            )}

            {!loading && collections.length === 0 && !creatingCollection && (
              <div className="ce__empty">
                <span className="ce__empty-icon">📂</span>
                <p className="ce__empty-text">No collections yet</p>
                <p className="ce__empty-hint">
                  Click <strong>+ New</strong> to create your first collection.
                </p>
              </div>
            )}

            {collections.map((collection) => {
              const isOpen = folders[collection.id] !== undefined;
              const isSelected = selectedCollection === collection.id;

              return (
                <div key={collection.id} className="ce__collection">
                  <div className="ce__collection-row">
                    <button
                      type="button"
                      className={[
                        "ce__collection-toggle",
                        isOpen ? "ce__collection-toggle--open" : "",
                        isSelected ? "ce__collection-toggle--selected" : "",
                      ].join(" ").trim()}
                      onClick={() => toggleCollection(collection.id)}
                    >
                      <span className="ce__chevron">▶</span>
                      <span className="ce__collection-icon">{isOpen ? "📂" : "📁"}</span>
                      <span className="ce__collection-name">{collection.name}</span>
                    </button>

                    <button
                      type="button"
                      className="ce__add-folder-btn"
                      title="New folder"
                      onClick={() => {
                        setFolders((cur) => ({ ...cur, [collection.id]: cur[collection.id] ?? [] }));
                        setCreatingFolderFor(collection.id);
                      }}
                    >
                      +
                    </button>
                  </div>

                  {isOpen && (
                    <div className="ce__folders">
                      <FolderTree
                        folders={folders[collection.id]}
                        selectedFolderId={selectedFolder?.id}
                        onSelect={handleFolderSelect}
                      />

                      {creatingFolderFor === collection.id && (
                        <InlineForm
                          placeholder="Folder name…"
                          onSubmit={(name) => handleCreateFolder(collection.id, name)}
                          onCancel={() => setCreatingFolderFor(null)}
                        />
                      )}

                      {folders[collection.id].length === 0 && creatingFolderFor !== collection.id && (
                        <p className="ce__no-folders">No folders yet</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Request panel (bottom of sidebar) ── */}
        {hasRequestContext && (
          <div className="ce__request-panel">
            <div className="ce__request-panel-header">
              <span className="ce__request-panel-label">{requestPanelLabel}</span>
              <button
                type="button"
                className="ce__add-request-btn"
                onClick={() => setCreatingRequest(true)}
                title="New request"
              >
                + Request
              </button>
            </div>

            {creatingRequest && (
              <NewRequestForm
                onSubmit={(name, method, url) => handleCreateRequest(name, method, url)}
                onCancel={() => setCreatingRequest(false)}
              />
            )}

            <RequestList
              requests={requests}
              selectedRequestId={selectedRequest?.id}
              onSelect={setSelectedRequest}
              loading={loadingRequests}
            />
          </div>
        )}
      </div>

      {/* ── Editor pane ── */}
      <div className="ce-workspace__main">
        {selectedRequest ? (
          <RequestEditor
            workspaceId={workspaceId}
            collectionId={selectedRequest.collectionId}
            requestId={selectedRequest.id}
          />
        ) : (
          <div className="re">
            <div className="re__empty">
              <span className="re__empty-icon">⚡</span>
              <p className="re__empty-text">No request selected</p>
              <p className="re__empty-hint">Pick a request from the explorer to open it here.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
