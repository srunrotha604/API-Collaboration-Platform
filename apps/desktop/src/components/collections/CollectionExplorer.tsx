import "./CollectionExplorer.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, BarChart2, ChevronRight, Download, Folder, FolderOpen, Plus, Trash2, Upload } from "lucide-react";
import type { ApiRequestListItem, Collection, CollectionFolder, HttpMethod } from "@apihub/types";
import { collectionService, requestService } from "../../lib/api";
import { FolderTree } from "./FolderTree";
import { RequestList } from "./RequestList";
import { RequestEditor } from "../requests/RequestEditor";
import { ConfirmDialog } from "../common/ConfirmDialog";
import { CollectionExportDialog, CollectionImportDialog } from "./CollectionIO";
import { CollectionAnalyticsDashboard } from "./CollectionAnalyticsDashboard";
import { OfflineBanner } from "../network/OfflineBanner";
import { SyncStatusBar } from "../sync/SyncStatusBar";
import { useNavigation } from "../../contexts/NavigationContext";
import { useCommandContext } from "../../contexts/CommandContext";
import { useSettings } from "../../contexts/SettingsContext";
import { useWorkspaceSync } from "../../contexts/WorkspaceSyncContext";
import { useNetwork } from "../../contexts/NetworkContext";
import { useAuth } from "../../app/providers/AuthProvider";
import { cacheManager } from "../../cache/cache-manager";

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
  const { currentDestination, navigate, goBack } = useNavigation();
  const {
    setActiveCollection,
    pendingCreateCollection,
    clearPendingCreateCollection,
  } = useCommandContext();
  const { settings } = useSettings();
  const { confirmBeforeDelete } = settings.general;

  const [collections, setCollections] = useState<Collection[]>([]);
  const [folders, setFolders] = useState<Record<string, CollectionFolder[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creatingCollection, setCreatingCollection] = useState(false);
  const [creatingFolderFor, setCreatingFolderFor] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<CollectionFolder | null>(null);
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [requests, setRequests] = useState<ApiRequestListItem[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [creatingRequest, setCreatingRequest] = useState(false);
  const [deleteCollectionId, setDeleteCollectionId] = useState<string | null>(null);
  const [deleteFolderTarget, setDeleteFolderTarget] = useState<CollectionFolder | null>(null);
  const [deleteRequestTarget, setDeleteRequestTarget] = useState<ApiRequestListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [showImport, setShowImport] = useState(false);

  // Offline / cache
  const { connectivityMode } = useNetwork();
  const { user } = useAuth();
  const userId = user?.userId ?? "";
  const isOffline = connectivityMode === "offline-readonly";
  const [cacheTimestamp, setCacheTimestamp] = useState<Date | null>(null);

  // Sync infrastructure
  const { subscribe, onReconnected } = useWorkspaceSync();

  // Mutable refs so sync callbacks always read current state without re-subscribing
  const selectedCollectionRef = useRef(selectedCollection);
  const selectedFolderRef     = useRef(selectedFolder);
  const foldersRef            = useRef(folders);
  const loadRequestsRef        = useRef<typeof loadRequests | null>(null);
  const selectedRequestIdRef  = useRef<string | null>(null);

  // Derive navigation state from context
  const selectedRequestId =
    currentDestination.type === "request-editor" ? currentDestination.requestId : null;
  const analyticsCollectionId =
    currentDestination.type === "collection-analytics" ? currentDestination.collectionId : null;
  const analyticsCollectionName =
    currentDestination.type === "collection-analytics"
      ? currentDestination.collectionName
      : undefined;

  // Open create-collection form when triggered from command palette
  useEffect(() => {
    if (pendingCreateCollection) {
      setCreatingCollection(true);
      clearPendingCreateCollection();
    }
  }, [pendingCreateCollection, clearPendingCreateCollection]);

  // Clear active collection from command context when this component unmounts
  useEffect(() => {
    return () => { setActiveCollection(null, null); };
  }, [setActiveCollection]);

  useEffect(() => {
    setCollections([]);
    setFolders({});
    setSelectedCollection(null);
    setSelectedFolder(null);
    setRequests([]);
    setError(null);
    setCreatingRequest(false);

    let cancelled = false;

    async function load() {
      setLoading(true);

      if (isOffline) {
        // Serve from cache
        try {
          const [cached, ts] = await Promise.all([
            cacheManager.getCollections(userId, workspaceId),
            cacheManager.getWorkspaceCacheTimestamp(userId, workspaceId),
          ]);
          if (!cancelled) {
            setCollections(cached);
            setCacheTimestamp(ts);
          }
        } catch {
          if (!cancelled) setError("No cached data available.");
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      try {
        const result = await collectionService.list(workspaceId);
        if (!cancelled) {
          setCollections(result);
          if (userId) {
            void cacheManager.saveCollections(userId, workspaceId, result).then(async () => {
              const ts = await cacheManager.getWorkspaceCacheTimestamp(userId, workspaceId);
              if (!cancelled) setCacheTimestamp(ts);
            }).catch(() => {/* non-critical */});
          }
        }
      } catch {
        if (!cancelled) setError("Unable to load collections.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, isOffline]);

  async function loadRequests(ctx: RequestContext) {
    setLoadingRequests(true);
    setRequests([]);
    const folderId = ctx.type === "folder" ? ctx.folderId : null;

    if (isOffline) {
      try {
        const cached = await cacheManager.getRequestListItems(userId, workspaceId, ctx.collectionId, folderId);
        setRequests(cached);
      } catch {
        setError("No cached request data available.");
      } finally {
        setLoadingRequests(false);
      }
      return;
    }

    try {
      const result =
        ctx.type === "collection"
          ? await requestService.listRoot(workspaceId, ctx.collectionId)
          : await requestService.listByFolder(workspaceId, ctx.collectionId, ctx.folderId);
      setRequests(result);
      if (userId) {
        void cacheManager.saveRequestListItems(userId, workspaceId, result).catch(() => {/* non-critical */});
      }
    } catch {
      setError("Unable to load requests.");
    } finally {
      setLoadingRequests(false);
    }
  }

  // ── Keep refs current on every render ─────────────────────────────────────
  useEffect(() => { selectedCollectionRef.current = selectedCollection; });
  useEffect(() => { selectedFolderRef.current = selectedFolder; });
  useEffect(() => { foldersRef.current = folders; });
  useEffect(() => { selectedRequestIdRef.current = selectedRequestId; });
  useEffect(() => { loadRequestsRef.current = loadRequests; });

  // Re-fetch authoritative data after reconnect
  const reloadAll = useCallback(async () => {
    try {
      const result = await collectionService.list(workspaceId);
      setCollections(result);
      if (userId) void cacheManager.saveCollections(userId, workspaceId, result).catch(() => {/* non-critical */});
      const openIds = Object.keys(foldersRef.current);
      await Promise.all(openIds.map(async (colId) => {
        const tree = await collectionService.getFolders(workspaceId, colId).catch(() => null);
        if (tree) {
          setFolders((cur) => cur[colId] !== undefined ? { ...cur, [colId]: tree } : cur);
          if (userId) void cacheManager.saveFolders(userId, workspaceId, colId, tree).catch(() => {/* non-critical */});
        }
      }));
      const folder = selectedFolderRef.current;
      const collection = selectedCollectionRef.current;
      if (folder) {
        void loadRequestsRef.current?.({ type: "folder", collectionId: folder.collectionId, folderId: folder.id });
      } else if (collection) {
        void loadRequestsRef.current?.({ type: "collection", collectionId: collection });
      }
    } catch { /* non-critical reconnect reload */ }
  }, [workspaceId]);

  // ── Sync event subscription ────────────────────────────────────────────────
  useEffect(() => {
    return subscribe((event) => {
      switch (event.type) {

        case "CollectionCreated": {
          const { collectionId, name, description } = event.payload;
          setCollections((cur) => {
            if (cur.some((c) => c.id === collectionId)) return cur;
            return [...cur, { id: collectionId, workspaceId, name, description: description ?? null } as unknown as Collection];
          });
          break;
        }

        case "CollectionUpdated": {
          const { collectionId, name, description } = event.payload;
          setCollections((cur) =>
            cur.map((c) => c.id === collectionId ? { ...c, name, description: description ?? null } : c)
          );
          break;
        }

        case "CollectionDeleted": {
          const { collectionId } = event.payload;
          setCollections((cur) => cur.filter((c) => c.id !== collectionId));
          setFolders((cur) => { const next = { ...cur }; delete next[collectionId]; return next; });
          if (selectedCollectionRef.current === collectionId) {
            setSelectedCollection(null);
            setRequests([]);
          }
          if (selectedFolderRef.current?.collectionId === collectionId) {
            setSelectedFolder(null);
            setRequests([]);
          }
          break;
        }

        case "FolderCreated": {
          const { collectionId, folderId, parentFolderId, name, description } = event.payload;
          if (foldersRef.current[collectionId] === undefined) break;
          const newFolder = {
            id: folderId, collectionId,
            parentFolderId: parentFolderId ?? null,
            name, description: description ?? null, children: [],
          } as unknown as CollectionFolder;
          setFolders((cur) => {
            if (cur[collectionId] === undefined) return cur;
            if (!parentFolderId) {
              return { ...cur, [collectionId]: [...cur[collectionId], newFolder] };
            }
            const insertInto = (list: CollectionFolder[]): CollectionFolder[] =>
              list.map((f) =>
                f.id === parentFolderId
                  ? { ...f, children: [...(f.children ?? []), newFolder] }
                  : { ...f, children: insertInto(f.children ?? []) }
              );
            return { ...cur, [collectionId]: insertInto(cur[collectionId]) };
          });
          break;
        }

        case "FolderUpdated": {
          const { collectionId, folderId, name } = event.payload;
          if (foldersRef.current[collectionId] === undefined) break;
          const patchName = (list: CollectionFolder[]): CollectionFolder[] =>
            list.map((f) =>
              f.id === folderId
                ? { ...f, name }
                : { ...f, children: patchName(f.children ?? []) }
            );
          setFolders((cur) => {
            if (cur[collectionId] === undefined) return cur;
            return { ...cur, [collectionId]: patchName(cur[collectionId]) };
          });
          if (selectedFolderRef.current?.id === folderId) {
            setSelectedFolder((f) => f ? { ...f, name } : f);
          }
          break;
        }

        case "FolderMoved": {
          const { collectionId } = event.payload;
          if (foldersRef.current[collectionId] === undefined) break;
          void collectionService.getFolders(workspaceId, collectionId)
            .then((tree) => setFolders((cur) =>
              cur[collectionId] !== undefined ? { ...cur, [collectionId]: tree } : cur
            ))
            .catch(() => {/* ignore */});
          break;
        }

        case "FolderDeleted": {
          const { collectionId, deletedFolderIds } = event.payload;
          if (foldersRef.current[collectionId] === undefined) break;
          const deletedSet = new Set(deletedFolderIds);
          const removeDeleted = (list: CollectionFolder[]): CollectionFolder[] =>
            list
              .filter((f) => !deletedSet.has(f.id))
              .map((f) => ({ ...f, children: removeDeleted(f.children ?? []) }));
          setFolders((cur) => {
            if (cur[collectionId] === undefined) return cur;
            return { ...cur, [collectionId]: removeDeleted(cur[collectionId]) };
          });
          if (selectedFolderRef.current && deletedSet.has(selectedFolderRef.current.id)) {
            setSelectedFolder(null);
            setRequests([]);
          }
          break;
        }

        case "RequestCreated": {
          const { collectionId, folderId } = event.payload;
          const curFolder = selectedFolderRef.current;
          const curCollection = selectedCollectionRef.current;
          const contextMatches =
            (folderId === null && curCollection === collectionId && curFolder === null) ||
            (folderId !== null && curFolder?.id === folderId);
          if (contextMatches) {
            const ctx: RequestContext = folderId
              ? { type: "folder", collectionId, folderId }
              : { type: "collection", collectionId };
            void loadRequestsRef.current?.(ctx);
          }
          break;
        }

        case "RequestUpdated": {
          const { requestId, name, method, url } = event.payload;
          setRequests((cur) =>
            cur.map((r) => r.id === requestId ? { ...r, name, method: method as HttpMethod, url } : r)
          );
          break;
        }

        case "RequestDeleted": {
          const { requestId } = event.payload;
          setRequests((cur) => cur.filter((r) => r.id !== requestId));
          if (selectedRequestIdRef.current === requestId) {
            navigate({ type: "collection-explorer" });
          }
          break;
        }

        case "RequestMoved": {
          const { collectionId, requestId, oldFolderId, newFolderId } = event.payload;
          const curFolder = selectedFolderRef.current;
          const curCollection = selectedCollectionRef.current;
          const wasVisible =
            (oldFolderId === null && curCollection === collectionId && curFolder === null) ||
            (oldFolderId !== null && curFolder?.id === oldFolderId);
          const isNowVisible =
            (newFolderId === null && curCollection === collectionId && curFolder === null) ||
            (newFolderId !== null && curFolder?.id === newFolderId);
          if (wasVisible) {
            setRequests((cur) => cur.filter((r) => r.id !== requestId));
          }
          if (isNowVisible && !wasVisible) {
            const ctx: RequestContext = newFolderId
              ? { type: "folder", collectionId, folderId: newFolderId }
              : { type: "collection", collectionId };
            void loadRequestsRef.current?.(ctx);
          }
          break;
        }

        case "RequestReordered": {
          const { orderedRequestIds } = event.payload;
          setRequests((cur) => {
            const indexMap = new Map(orderedRequestIds.map((id, i) => [id, i]));
            return [...cur].sort((a, b) => (indexMap.get(a.id) ?? Infinity) - (indexMap.get(b.id) ?? Infinity));
          });
          break;
        }
      }
    });
  }, [subscribe, workspaceId, navigate]);

  // Post-reconnect full reload
  useEffect(() => {
    return onReconnected(() => { void reloadAll(); });
  }, [onReconnected, reloadAll]);

  async function toggleCollection(collectionId: string) {
    if (folders[collectionId] !== undefined) {
      setFolders((cur) => { const next = { ...cur }; delete next[collectionId]; return next; });
      if (selectedCollection === collectionId) {
        setSelectedCollection(null);
        setRequests([]);
        setActiveCollection(null, null);
      }
      return;
    }

    setSelectedCollection(collectionId);
    setActiveCollection(
      collectionId,
      collections.find((c) => c.id === collectionId)?.name ?? null,
    );
    setSelectedFolder(null);
    setCreatingRequest(false);

    if (isOffline) {
      const [tree] = await Promise.all([
        cacheManager.getFolders(userId, workspaceId, collectionId).catch(() => [] as CollectionFolder[]),
        loadRequests({ type: "collection", collectionId }),
      ]);
      setFolders((cur) => ({ ...cur, [collectionId]: tree }));
      return;
    }

    const [tree] = await Promise.all([
      collectionService.getFolders(workspaceId, collectionId).then((t) => {
        if (userId) void cacheManager.saveFolders(userId, workspaceId, collectionId, t).catch(() => {/* non-critical */});
        return t;
      }).catch(() => {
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

  async function executeDeleteCollection(id: string) {
    setDeleting(true);
    try {
      await collectionService.delete(workspaceId, id);
      setCollections((cur) => cur.filter((c) => c.id !== id));
      setFolders((cur) => { const next = { ...cur }; delete next[id]; return next; });
      if (selectedCollection === id) { setSelectedCollection(null); setRequests([]); }
      if (selectedFolder?.collectionId === id) { setSelectedFolder(null); setRequests([]); }
      setDeleteCollectionId(null);
    } catch {
      setError("Failed to delete collection.");
    } finally {
      setDeleting(false);
    }
  }

  async function confirmDeleteCollection() {
    if (!deleteCollectionId) return;
    await executeDeleteCollection(deleteCollectionId);
  }

  async function executeDeleteFolder(target: CollectionFolder) {
    setDeleting(true);
    try {
      await collectionService.deleteFolder(workspaceId, target.collectionId, target.id);
      setFolders((cur) => {
        const colId = target.collectionId;
        const removeFolderDeep = (list: CollectionFolder[]): CollectionFolder[] =>
          list.filter((f) => f.id !== target.id)
              .map((f) => ({ ...f, children: removeFolderDeep(f.children ?? []) }));
        return { ...cur, [colId]: removeFolderDeep(cur[colId] ?? []) };
      });
      if (selectedFolder?.id === target.id) { setSelectedFolder(null); setRequests([]); }
      setDeleteFolderTarget(null);
    } catch {
      setError("Failed to delete folder.");
    } finally {
      setDeleting(false);
    }
  }

  async function confirmDeleteFolder() {
    if (!deleteFolderTarget) return;
    await executeDeleteFolder(deleteFolderTarget);
  }

  async function executeDeleteRequest(target: ApiRequestListItem) {
    setDeleting(true);
    try {
      await requestService.delete(workspaceId, target.collectionId, target.id);
      setRequests((cur) => cur.filter((r) => r.id !== target.id));
      if (selectedRequestId === target.id) navigate({ type: "collection-explorer" });
      setDeleteRequestTarget(null);
    } catch {
      setError("Failed to delete request.");
    } finally {
      setDeleting(false);
    }
  }

  async function confirmDeleteRequest() {
    if (!deleteRequestTarget) return;
    await executeDeleteRequest(deleteRequestTarget);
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
    navigate({ type: "request-editor", collectionId: created.collectionId, requestId: created.id });
    setCreatingRequest(false);
  }

  function openAnalytics(collection: Collection) {
    if (
      currentDestination.type === "collection-analytics" &&
      currentDestination.collectionId === collection.id
    ) {
      goBack();
    } else {
      navigate({ type: "collection-analytics", collectionId: collection.id, collectionName: collection.name });
    }
  }

  function selectRequest(req: ApiRequestListItem) {
    navigate({ type: "request-editor", collectionId: req.collectionId, requestId: req.id });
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
        {isOffline && <OfflineBanner cachedAt={cacheTimestamp} />}
        {!isOffline && <SyncStatusBar workspaceId={workspaceId} />}
        <div className="ce">
          <div className="ce__header">
            <h2 className="ce__title">Collections</h2>
            <div className="ce__header-actions">
              <button
                type="button"
                className="ce__io-btn"
                title={isOffline ? "Unavailable offline" : "Import collection"}
                onClick={() => !isOffline && setShowImport(true)}
                disabled={isOffline}
              >
                <Upload size={14} />
              </button>
              <button
                type="button"
                className="ce__io-btn"
                title="Export collection"
                onClick={() => setShowExport(true)}
                disabled={collections.length === 0}
              >
                <Download size={14} />
              </button>
              <button
                type="button"
                className="ce__new-btn"
                onClick={() => { if (!isOffline) { setCreatingCollection(true); setCreatingFolderFor(null); } }}
                disabled={isOffline}
                title={isOffline ? "Unavailable offline" : undefined}
              >
                + New
              </button>
            </div>
          </div>

          <div className="ce__body">
            {error && (
              <div className="ce__error" role="alert">
                <AlertTriangle size={14} className="ce__error-icon" />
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
                <FolderOpen size={32} className="ce__empty-icon" />
                <p className="ce__empty-text">No collections yet</p>
                <p className="ce__empty-hint">
                  Click <strong>+ New</strong> to create your first collection.
                </p>
              </div>
            )}

            {collections.map((collection) => {
              const isOpen = folders[collection.id] !== undefined;
              const isSelected = selectedCollection === collection.id;
              const analyticsActive =
                currentDestination.type === "collection-analytics" &&
                currentDestination.collectionId === collection.id;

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
                      <ChevronRight
                        size={12}
                        className="ce__chevron"
                        style={{ transform: isOpen ? "rotate(90deg)" : "none", transition: "transform 150ms" }}
                      />
                      <span className="ce__collection-icon">
                        {isOpen ? <FolderOpen size={14} /> : <Folder size={14} />}
                      </span>
                      <span className="ce__collection-name">{collection.name}</span>
                    </button>

                    <button
                      type="button"
                      className="ce__add-folder-btn"
                      title={isOffline ? "Unavailable offline" : "New folder"}
                      disabled={isOffline}
                      onClick={() => {
                        if (isOffline) return;
                        setFolders((cur) => ({ ...cur, [collection.id]: cur[collection.id] ?? [] }));
                        setCreatingFolderFor(collection.id);
                      }}
                    >
                      <Plus size={13} />
                    </button>
                    <button
                      type="button"
                      className={[
                        "ce__analytics-btn",
                        analyticsActive ? "ce__analytics-btn--active" : "",
                      ].join(" ").trim()}
                      title="Collection analytics"
                      onClick={(e) => { e.stopPropagation(); openAnalytics(collection); }}
                    >
                      <BarChart2 size={13} />
                    </button>
                    <button
                      type="button"
                      className="ce__delete-collection-btn"
                      title={isOffline ? "Unavailable offline" : "Delete collection"}
                      disabled={isOffline}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isOffline) return;
                        if (!confirmBeforeDelete) {
                          void executeDeleteCollection(collection.id);
                        } else {
                          setDeleteCollectionId(collection.id);
                        }
                      }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>

                  {isOpen && (
                    <div className="ce__folders">
                      <FolderTree
                        folders={folders[collection.id]}
                        selectedFolderId={selectedFolder?.id}
                        onSelect={handleFolderSelect}
                        onDelete={isOffline ? undefined : (folder) => {
                          if (!confirmBeforeDelete) {
                            void executeDeleteFolder(folder);
                          } else {
                            setDeleteFolderTarget(folder);
                          }
                        }}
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
                onClick={() => { if (!isOffline) setCreatingRequest(true); }}
                disabled={isOffline}
                title={isOffline ? "Unavailable offline" : "New request"}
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
              selectedRequestId={selectedRequestId ?? undefined}
              onSelect={selectRequest}
              onDelete={isOffline ? undefined : (req) => {
                  if (!confirmBeforeDelete) {
                    void executeDeleteRequest(req);
                  } else {
                    setDeleteRequestTarget(req);
                  }
                }}
              loading={loadingRequests}
            />
          </div>
        )}
      </div>

      {/* ── Editor / Analytics pane ── */}
      <div className="ce-workspace__main">
        {currentDestination.type === "collection-analytics" ? (
          <div className="ce__analytics-pane">
            <div className="ce__analytics-pane-header">
              <button
                type="button"
                className="ce__analytics-back-btn"
                onClick={() => goBack()}
              >
                ← Back
              </button>
              <span className="ce__analytics-pane-title">
                {analyticsCollectionName}
              </span>
            </div>
            <div className="ce__analytics-pane-body">
              <CollectionAnalyticsDashboard
                workspaceId={workspaceId}
                collectionId={analyticsCollectionId!}
                collectionName={analyticsCollectionName}
              />
            </div>
          </div>
        ) : currentDestination.type === "request-editor" ? (
          <RequestEditor
            workspaceId={workspaceId}
            collectionId={currentDestination.collectionId}
            requestId={currentDestination.requestId}
            onNavigateToEnvironments={(envId?: string) =>
              navigate({ type: "workspace-environments", focusEnvId: envId })
            }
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

      {deleteCollectionId && (
        <ConfirmDialog
          title="Delete collection?"
          description="This will permanently delete the collection and all its requests. This cannot be undone."
          confirmLabel="Delete collection"
          destructive
          loading={deleting}
          onConfirm={() => void confirmDeleteCollection()}
          onCancel={() => setDeleteCollectionId(null)}
        />
      )}

      {deleteFolderTarget && (
        <ConfirmDialog
          title="Delete folder?"
          description={`Delete "${deleteFolderTarget.name}" and all its requests? This cannot be undone.`}
          confirmLabel="Delete folder"
          destructive
          loading={deleting}
          onConfirm={() => void confirmDeleteFolder()}
          onCancel={() => setDeleteFolderTarget(null)}
        />
      )}

      {deleteRequestTarget && (
        <ConfirmDialog
          title="Delete request?"
          description={`Delete "${deleteRequestTarget.name}"? This cannot be undone.`}
          confirmLabel="Delete request"
          destructive
          loading={deleting}
          onConfirm={() => void confirmDeleteRequest()}
          onCancel={() => setDeleteRequestTarget(null)}
        />
      )}

      {showExport && (
        <CollectionExportDialog
          workspaceId={workspaceId}
          collections={collections}
          onClose={() => setShowExport(false)}
        />
      )}

      {showImport && (
        <CollectionImportDialog
          workspaceId={workspaceId}
          onImported={(col) => {
            setCollections((cur) => [...cur, col]);
            setShowImport(false);
          }}
          onClose={() => setShowImport(false)}
        />
      )}
    </div>
  );
}
