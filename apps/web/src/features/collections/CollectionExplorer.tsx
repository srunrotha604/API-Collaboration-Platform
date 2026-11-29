"use client";

import "./CollectionExplorer.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Collection, CollectionFolder, ApiRequestListItem, HttpMethod } from "@apihub/types";
import { collectionService, requestService } from "@/lib/api";
import { ConfirmDialog } from "@apihub/ui";

// ── Tree helpers ──────────────────────────────────────────────────────────────

function updateFolderInTree(
  folders: CollectionFolder[],
  id: string,
  patch: Partial<CollectionFolder>,
): CollectionFolder[] {
  return folders.map((f) => {
    if (f.id === id) return { ...f, ...patch };
    if (f.children?.length)
      return { ...f, children: updateFolderInTree(f.children, id, patch) };
    return f;
  });
}

function insertFolderInTree(
  folders: CollectionFolder[],
  parentId: string,
  newFolder: CollectionFolder,
): CollectionFolder[] {
  return folders.map((f) => {
    if (f.id === parentId)
      return { ...f, children: [...(f.children ?? []), newFolder] };
    if (f.children?.length)
      return { ...f, children: insertFolderInTree(f.children, parentId, newFolder) };
    return f;
  });
}

function removeFolderFromTree(
  folders: CollectionFolder[],
  id: string,
): CollectionFolder[] {
  return folders
    .filter((f) => f.id !== id)
    .map((f) =>
      f.children?.length
        ? { ...f, children: removeFolderFromTree(f.children, id) }
        : f,
    );
}

// ── Method badge ──────────────────────────────────────────────────────────────

const METHOD_COLOR: Record<string, string> = {
  GET: "#10b981",
  POST: "#f59e0b",
  PUT: "#6366f1",
  PATCH: "#8b5cf6",
  DELETE: "#ef4444",
  HEAD: "#64748b",
  OPTIONS: "#94a3b8",
};

function MethodBadge({ method }: { method: string }) {
  return (
    <span className="ce-method" style={{ color: METHOD_COLOR[method] ?? "#64748b" }}>
      {method}
    </span>
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface CollectionData {
  folders: CollectionFolder[];
  rootRequests: ApiRequestListItem[];
  folderRequests: Record<string, ApiRequestListItem[] | undefined>;
  loaded: boolean;
}

interface DeleteTarget {
  type: "collection" | "folder" | "request";
  id: string;
  collectionId: string;
  name: string;
}

interface SelectedRequest {
  request: ApiRequestListItem;
  collectionId: string;
  collectionName: string;
}

// ── Main component ────────────────────────────────────────────────────────────

export function CollectionExplorer({ workspaceId }: { workspaceId: string }) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [data, setData] = useState<Record<string, CollectionData>>({});

  const [selected, setSelected] = useState<SelectedRequest | null>(null);

  // Inline editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingType, setEditingType] = useState<"collection" | "folder" | null>(null);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState("");
  const editRef = useRef<HTMLInputElement>(null);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create collection form
  const [showNewCol, setShowNewCol] = useState(false);
  const [newColName, setNewColName] = useState("");
  const [newColDesc, setNewColDesc] = useState("");
  const [savingCol, setSavingCol] = useState(false);
  const [newColErr, setNewColErr] = useState<string | null>(null);

  // Create folder form: { collectionId, parentFolderId }
  const [newFolderCtx, setNewFolderCtx] = useState<{ collectionId: string; parentFolderId: string | null } | null>(null);
  const [newFolderName, setNewFolderName] = useState("");
  const [savingFolder, setSavingFolder] = useState(false);

  // Create request modal
  const [newReqCtx, setNewReqCtx] = useState<{ collectionId: string; folderId: string | null } | null>(null);
  const [newReqName, setNewReqName] = useState("");
  const [newReqMethod, setNewReqMethod] = useState<HttpMethod>("GET");
  const [newReqUrl, setNewReqUrl] = useState("");
  const [savingReq, setSavingReq] = useState(false);

  // ── Load collections ────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await collectionService.list(workspaceId);
      setCollections(result);
    } catch {
      setError("Failed to load collections.");
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => { void load(); }, [load]);

  // ── Load collection content when first expanded ─────────────────────────────

  async function loadCollectionContent(collectionId: string) {
    if (data[collectionId]?.loaded) return;
    setData((prev) => ({
      ...prev,
      [collectionId]: prev[collectionId] ?? {
        folders: [],
        rootRequests: [],
        folderRequests: {},
        loaded: false,
      },
    }));
    const [folders, rootRequests] = await Promise.all([
      collectionService.getFolders(workspaceId, collectionId).catch(() => [] as CollectionFolder[]),
      requestService.listRoot(workspaceId, collectionId).catch(() => [] as ApiRequestListItem[]),
    ]);
    setData((prev) => ({
      ...prev,
      [collectionId]: {
        folders: folders as CollectionFolder[],
        rootRequests: rootRequests as ApiRequestListItem[],
        folderRequests: prev[collectionId]?.folderRequests ?? {},
        loaded: true,
      },
    }));
  }

  async function loadFolderRequests(collectionId: string, folderId: string) {
    if (data[collectionId]?.folderRequests[folderId] !== undefined) return;
    try {
      const reqs = await requestService.listByFolder(workspaceId, collectionId, folderId);
      setData((prev) => ({
        ...prev,
        [collectionId]: {
          ...prev[collectionId]!,
          folderRequests: { ...prev[collectionId]!.folderRequests, [folderId]: reqs as ApiRequestListItem[] },
        },
      }));
    } catch {
      setData((prev) => ({
        ...prev,
        [collectionId]: {
          ...prev[collectionId]!,
          folderRequests: { ...prev[collectionId]!.folderRequests, [folderId]: [] },
        },
      }));
    }
  }

  // ── Toggle expand ───────────────────────────────────────────────────────────

  function toggleCollection(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); }
      else { next.add(id); void loadCollectionContent(id); }
      return next;
    });
  }

  function toggleFolder(collectionId: string, folderId: string) {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) { next.delete(folderId); }
      else { next.add(folderId); void loadFolderRequests(collectionId, folderId); }
      return next;
    });
  }

  // ── Inline editing ──────────────────────────────────────────────────────────

  function startEdit(type: "collection" | "folder", id: string, name: string, colId?: string) {
    setEditingType(type);
    setEditingId(id);
    setEditVal(name);
    setEditingColId(colId ?? null);
    setTimeout(() => { editRef.current?.select(); }, 0);
  }

  async function commitEdit() {
    const trimmed = editVal.trim();
    if (!trimmed || !editingId) { cancelEdit(); return; }
    try {
      if (editingType === "collection") {
        await collectionService.update(workspaceId, editingId, { name: trimmed });
        setCollections((prev) => prev.map((c) => c.id === editingId ? { ...c, name: trimmed } : c));
        if (selected?.collectionId === editingId)
          setSelected((s) => s ? { ...s, collectionName: trimmed } : s);
      } else if (editingType === "folder" && editingColId) {
        await collectionService.updateFolder(workspaceId, editingColId, editingId, { name: trimmed });
        setData((prev) => {
          const d = prev[editingColId!];
          if (!d) return prev;
          return { ...prev, [editingColId!]: { ...d, folders: updateFolderInTree(d.folders, editingId!, { name: trimmed }) } };
        });
      }
    } catch { /* name stays unchanged */ }
    cancelEdit();
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingType(null);
    setEditVal("");
    setEditingColId(null);
  }

  // ── Create collection ───────────────────────────────────────────────────────

  async function handleCreateCollection(e: React.FormEvent) {
    e.preventDefault();
    const name = newColName.trim();
    if (!name) return;
    setSavingCol(true);
    setNewColErr(null);
    try {
      const created = await collectionService.create(workspaceId, {
        name,
        description: newColDesc.trim() || undefined,
      });
      setCollections((prev) => [...prev, created as Collection]);
      setNewColName("");
      setNewColDesc("");
      setShowNewCol(false);
    } catch {
      setNewColErr("Failed to create collection.");
    } finally {
      setSavingCol(false);
    }
  }

  // ── Create folder ───────────────────────────────────────────────────────────

  async function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderCtx) return;
    const name = newFolderName.trim();
    if (!name) return;
    setSavingFolder(true);
    try {
      const created = await collectionService.createFolder(workspaceId, newFolderCtx.collectionId, {
        name,
        parentFolderId: newFolderCtx.parentFolderId,
      });
      const newFolder: CollectionFolder = { ...(created as CollectionFolder), children: [] };
      setData((prev) => {
        const d = prev[newFolderCtx.collectionId];
        if (!d) return prev;
        const updatedFolders = newFolderCtx.parentFolderId
          ? insertFolderInTree(d.folders, newFolderCtx.parentFolderId, newFolder)
          : [...d.folders, newFolder];
        return { ...prev, [newFolderCtx.collectionId]: { ...d, folders: updatedFolders } };
      });
      setNewFolderName("");
      setNewFolderCtx(null);
    } catch { /* silent */ }
    finally { setSavingFolder(false); }
  }

  // ── Create request ──────────────────────────────────────────────────────────

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!newReqCtx) return;
    const name = newReqName.trim();
    if (!name) return;
    setSavingReq(true);
    try {
      const created = await requestService.create(workspaceId, newReqCtx.collectionId, {
        name,
        method: newReqMethod,
        url: newReqUrl.trim() || "https://",
        folderId: newReqCtx.folderId,
        isDeprecated: false,
      });
      const req = created as ApiRequestListItem;
      const { collectionId, folderId } = newReqCtx;
      setData((prev) => {
        const d = prev[collectionId];
        if (!d) return prev;
        if (!folderId) {
          return { ...prev, [collectionId]: { ...d, rootRequests: [...d.rootRequests, req] } };
        }
        return {
          ...prev,
          [collectionId]: {
            ...d,
            folderRequests: { ...d.folderRequests, [folderId]: [...(d.folderRequests[folderId] ?? []), req] },
          },
        };
      });
      setNewReqName("");
      setNewReqMethod("GET");
      setNewReqUrl("");
      setNewReqCtx(null);
    } catch { /* silent */ }
    finally { setSavingReq(false); }
  }

  // ── Delete ──────────────────────────────────────────────────────────────────

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.type === "collection") {
        await collectionService.delete(workspaceId, deleteTarget.id);
        setCollections((prev) => prev.filter((c) => c.id !== deleteTarget.id));
        setData((prev) => { const n = { ...prev }; delete n[deleteTarget.id]; return n; });
        setExpanded((prev) => { const n = new Set(prev); n.delete(deleteTarget.id); return n; });
        if (selected?.collectionId === deleteTarget.id) setSelected(null);
      } else if (deleteTarget.type === "folder") {
        await collectionService.deleteFolder(workspaceId, deleteTarget.collectionId, deleteTarget.id);
        setData((prev) => {
          const d = prev[deleteTarget.collectionId];
          if (!d) return prev;
          return { ...prev, [deleteTarget.collectionId]: { ...d, folders: removeFolderFromTree(d.folders, deleteTarget.id) } };
        });
      } else if (deleteTarget.type === "request") {
        await requestService.delete(workspaceId, deleteTarget.collectionId, deleteTarget.id);
        setData((prev) => {
          const d = prev[deleteTarget.collectionId];
          if (!d) return prev;
          const updatedFolderReqs: Record<string, ApiRequestListItem[] | undefined> = {};
          for (const [fid, reqs] of Object.entries(d.folderRequests)) {
            updatedFolderReqs[fid] = reqs?.filter((r) => r.id !== deleteTarget.id);
          }
          return {
            ...prev,
            [deleteTarget.collectionId]: {
              ...d,
              rootRequests: d.rootRequests.filter((r) => r.id !== deleteTarget.id),
              folderRequests: updatedFolderReqs,
            },
          };
        });
        if (selected?.request.id === deleteTarget.id) setSelected(null);
      }
    } catch { /* silent */ }
    setDeleting(false);
    setDeleteTarget(null);
  }

  // ── Render ────────────────────────────────────────────────────────────────

  function renderRequests(reqs: ApiRequestListItem[], colId: string, colName: string, depth: number) {
    return reqs.map((r) => (
      <button
        key={r.id}
        type="button"
        className={`ce-req${selected?.request.id === r.id ? " ce-req--active" : ""}`}
        style={{ paddingLeft: 20 + depth * 16 }}
        onClick={() => setSelected({ request: r, collectionId: colId, collectionName: colName })}
      >
        <MethodBadge method={r.method} />
        <span className="ce-req__name">{r.name}</span>
        <span className="ce-req__actions">
          <button
            type="button"
            className="ce-icon-btn ce-icon-btn--danger"
            title="Delete request"
            onClick={(e) => { e.stopPropagation(); setDeleteTarget({ type: "request", id: r.id, collectionId: colId, name: r.name }); }}
          >
            <TrashIcon />
          </button>
        </span>
      </button>
    ));
  }

  function renderFolders(
    folders: CollectionFolder[],
    colId: string,
    colName: string,
    depth: number,
  ): React.ReactNode {
    return folders.map((folder) => {
      const isOpen = expandedFolders.has(folder.id);
      const folderReqs = data[colId]?.folderRequests[folder.id];
      const isEditing = editingType === "folder" && editingId === folder.id;

      return (
        <div key={folder.id} className="ce-folder">
          <div className="ce-folder__row" style={{ paddingLeft: 12 + depth * 16 }}>
            <button
              type="button"
              className="ce-folder__toggle"
              onClick={() => toggleFolder(colId, folder.id)}
              aria-label={isOpen ? "Collapse folder" : "Expand folder"}
            >
              <ChevronIcon open={isOpen} />
            </button>
            <FolderIcon />
            {isEditing ? (
              <input
                ref={editRef}
                className="ce-inline-edit"
                value={editVal}
                onChange={(e) => setEditVal(e.target.value)}
                onBlur={() => void commitEdit()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void commitEdit();
                  if (e.key === "Escape") cancelEdit();
                }}
              />
            ) : (
              <span
                className="ce-folder__name"
                onDoubleClick={() => startEdit("folder", folder.id, folder.name, colId)}
              >
                {folder.name}
              </span>
            )}
            <span className="ce-row__actions">
              <button type="button" className="ce-icon-btn" title="Rename folder"
                onClick={() => startEdit("folder", folder.id, folder.name, colId)}>
                <PencilIcon />
              </button>
              <button type="button" className="ce-icon-btn" title="New subfolder"
                onClick={() => { setNewFolderCtx({ collectionId: colId, parentFolderId: folder.id }); setNewFolderName(""); }}>
                <FolderPlusIcon />
              </button>
              <button type="button" className="ce-icon-btn" title="New request"
                onClick={() => { setNewReqCtx({ collectionId: colId, folderId: folder.id }); setNewReqName(""); setNewReqMethod("GET"); setNewReqUrl(""); }}>
                <PlusIcon />
              </button>
              <button type="button" className="ce-icon-btn ce-icon-btn--danger" title="Delete folder"
                onClick={() => setDeleteTarget({ type: "folder", id: folder.id, collectionId: colId, name: folder.name })}>
                <TrashIcon />
              </button>
            </span>
          </div>

          {isOpen && (
            <div className="ce-folder__body">
              {folderReqs === undefined ? (
                <div className="ce-loading-row" style={{ paddingLeft: 20 + (depth + 1) * 16 }}>
                  <div className="ce-spinner-sm" />
                </div>
              ) : (
                <>
                  {renderRequests(folderReqs, colId, colName, depth + 1)}
                  {renderFolders(folder.children ?? [], colId, colName, depth + 1)}
                  {newFolderCtx?.collectionId === colId && newFolderCtx.parentFolderId === folder.id && (
                    <form
                      className="ce-inline-form"
                      style={{ paddingLeft: 20 + (depth + 1) * 16 }}
                      onSubmit={(e) => void handleCreateFolder(e)}
                    >
                      <input
                        autoFocus
                        className="ce-inline-form__input"
                        placeholder="Folder name"
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Escape") setNewFolderCtx(null); }}
                        disabled={savingFolder}
                      />
                      <button type="submit" className="ce-inline-form__btn" disabled={savingFolder || !newFolderName.trim()}>
                        {savingFolder ? "…" : "Add"}
                      </button>
                      <button type="button" className="ce-inline-form__cancel" onClick={() => setNewFolderCtx(null)}>✕</button>
                    </form>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      );
    });
  }

  // ── Tree sidebar ────────────────────────────────────────────────────────────

  const tree = (
    <div className="ce-tree">
      <div className="ce-tree__header">
        <span className="ce-tree__title">Collections</span>
        <button
          type="button"
          className="ce-tree__new-btn"
          title="New collection"
          onClick={() => { setShowNewCol(true); setNewColName(""); setNewColDesc(""); setNewColErr(null); }}
        >
          <PlusIcon /> New
        </button>
      </div>

      {loading && (
        <div className="ce-state-row">
          <div className="ce-spinner" />
          <span>Loading…</span>
        </div>
      )}

      {!loading && error && (
        <div className="ce-state-row ce-state-row--error">
          <span>{error}</span>
          <button type="button" className="ce-retry-btn" onClick={() => void load()}>Retry</button>
        </div>
      )}

      {!loading && !error && collections.length === 0 && !showNewCol && (
        <div className="ce-empty">
          <div className="ce-empty__icon">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              <line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>
            </svg>
          </div>
          <p>No collections yet</p>
          <button type="button" className="ce-empty__cta" onClick={() => setShowNewCol(true)}>
            Create first collection
          </button>
        </div>
      )}

      {!loading && !error && collections.map((col) => {
        const isOpen = expanded.has(col.id);
        const colData = data[col.id];
        const isEditing = editingType === "collection" && editingId === col.id;

        return (
          <div key={col.id} className="ce-col">
            <div className="ce-col__row">
              <button
                type="button"
                className="ce-col__toggle"
                onClick={() => toggleCollection(col.id)}
                aria-expanded={isOpen}
              >
                <ChevronIcon open={isOpen} />
              </button>
              <CollectionIcon />
              {isEditing ? (
                <input
                  ref={editRef}
                  className="ce-inline-edit"
                  value={editVal}
                  onChange={(e) => setEditVal(e.target.value)}
                  onBlur={() => void commitEdit()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void commitEdit();
                    if (e.key === "Escape") cancelEdit();
                  }}
                />
              ) : (
                <span
                  className="ce-col__name"
                  onDoubleClick={() => startEdit("collection", col.id, col.name)}
                >
                  {col.name}
                </span>
              )}
              <span className="ce-row__actions">
                <button type="button" className="ce-icon-btn" title="Rename collection"
                  onClick={() => startEdit("collection", col.id, col.name)}>
                  <PencilIcon />
                </button>
                <button type="button" className="ce-icon-btn" title="New folder"
                  onClick={() => {
                    if (!isOpen) toggleCollection(col.id);
                    setNewFolderCtx({ collectionId: col.id, parentFolderId: null });
                    setNewFolderName("");
                  }}>
                  <FolderPlusIcon />
                </button>
                <button type="button" className="ce-icon-btn" title="New request"
                  onClick={() => {
                    if (!isOpen) toggleCollection(col.id);
                    setNewReqCtx({ collectionId: col.id, folderId: null });
                    setNewReqName(""); setNewReqMethod("GET"); setNewReqUrl("");
                  }}>
                  <PlusIcon />
                </button>
                <button type="button" className="ce-icon-btn ce-icon-btn--danger" title="Delete collection"
                  onClick={() => setDeleteTarget({ type: "collection", id: col.id, collectionId: col.id, name: col.name })}>
                  <TrashIcon />
                </button>
              </span>
            </div>

            {isOpen && (
              <div className="ce-col__body">
                {!colData?.loaded ? (
                  <div className="ce-loading-row" style={{ paddingLeft: 32 }}>
                    <div className="ce-spinner-sm" />
                  </div>
                ) : (
                  <>
                    {renderRequests(colData.rootRequests, col.id, col.name, 1)}
                    {renderFolders(colData.folders, col.id, col.name, 0)}

                    {newFolderCtx?.collectionId === col.id && newFolderCtx.parentFolderId === null && (
                      <form
                        className="ce-inline-form"
                        style={{ paddingLeft: 32 }}
                        onSubmit={(e) => void handleCreateFolder(e)}
                      >
                        <input
                          autoFocus
                          className="ce-inline-form__input"
                          placeholder="Folder name"
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Escape") setNewFolderCtx(null); }}
                          disabled={savingFolder}
                        />
                        <button type="submit" className="ce-inline-form__btn" disabled={savingFolder || !newFolderName.trim()}>
                          {savingFolder ? "…" : "Add"}
                        </button>
                        <button type="button" className="ce-inline-form__cancel" onClick={() => setNewFolderCtx(null)}>✕</button>
                      </form>
                    )}

                    {colData.rootRequests.length === 0 && colData.folders.length === 0 &&
                      !newFolderCtx && !newReqCtx && (
                        <div className="ce-empty-collection">Empty — add a folder or request above</div>
                      )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}

      {showNewCol && (
        <form className="ce-new-collection-form" onSubmit={(e) => void handleCreateCollection(e)}>
          <input
            autoFocus
            className="ce-new-collection-form__input"
            placeholder="Collection name"
            value={newColName}
            onChange={(e) => setNewColName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setShowNewCol(false); }}
            disabled={savingCol}
            maxLength={100}
          />
          <input
            className="ce-new-collection-form__input ce-new-collection-form__input--desc"
            placeholder="Description (optional)"
            value={newColDesc}
            onChange={(e) => setNewColDesc(e.target.value)}
            disabled={savingCol}
          />
          {newColErr && <p className="ce-new-collection-form__error">{newColErr}</p>}
          <div className="ce-new-collection-form__actions">
            <button type="submit" className="ce-btn ce-btn--primary" disabled={savingCol || !newColName.trim()}>
              {savingCol ? "Creating…" : "Create"}
            </button>
            <button type="button" className="ce-btn" onClick={() => setShowNewCol(false)} disabled={savingCol}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );

  // ── Request pane ────────────────────────────────────────────────────────────

  const pane = selected ? (
    <div className="ce-pane">
      <div className="ce-pane__header">
        <MethodBadge method={selected.request.method} />
        <h2 className="ce-pane__title">{selected.request.name}</h2>
      </div>
      <div className="ce-pane__url">{selected.request.url || <em style={{ opacity: 0.5 }}>No URL set</em>}</div>
      <dl className="ce-pane__meta">
        <dt>Collection</dt>
        <dd>{selected.collectionName}</dd>
        <dt>Last updated</dt>
        <dd>{new Date(selected.request.updatedAt).toLocaleString()}</dd>
      </dl>
      <div className="ce-pane__placeholder">
        <div className="ce-pane__placeholder-icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
          </svg>
        </div>
        <p>Request editor</p>
        <span>Full editing experience available in the next step.</span>
      </div>
    </div>
  ) : (
    <div className="ce-pane ce-pane--empty">
      <div className="ce-pane__placeholder">
        <div className="ce-pane__placeholder-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
          </svg>
        </div>
        <p>Select a request</p>
        <span>Choose a request from the collection tree to view its details.</span>
      </div>
    </div>
  );

  // ── Root ───────────────────────────────────────────────────────────────────

  return (
    <div className="ce-root">
      {tree}
      {pane}

      {newReqCtx && (
        <div className="ce-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setNewReqCtx(null); }}>
          <div className="ce-modal">
            <h3 className="ce-modal__title">New request</h3>
            <form onSubmit={(e) => void handleCreateRequest(e)}>
              <label className="ce-modal__label">Name</label>
              <input
                autoFocus
                className="ce-modal__input"
                placeholder="e.g. Get user"
                value={newReqName}
                onChange={(e) => setNewReqName(e.target.value)}
                disabled={savingReq}
                maxLength={100}
              />
              <label className="ce-modal__label">Method</label>
              <select
                className="ce-modal__select"
                value={newReqMethod}
                onChange={(e) => setNewReqMethod(e.target.value as HttpMethod)}
                disabled={savingReq}
              >
                {(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as HttpMethod[]).map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <label className="ce-modal__label">URL</label>
              <input
                className="ce-modal__input"
                placeholder="https://api.example.com/endpoint"
                value={newReqUrl}
                onChange={(e) => setNewReqUrl(e.target.value)}
                disabled={savingReq}
              />
              <div className="ce-modal__actions">
                <button type="submit" className="ce-btn ce-btn--primary" disabled={savingReq || !newReqName.trim()}>
                  {savingReq ? "Creating…" : "Create"}
                </button>
                <button type="button" className="ce-btn" onClick={() => setNewReqCtx(null)} disabled={savingReq}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title={`Delete ${deleteTarget.type}`}
          description={
            deleteTarget.type === "collection"
              ? `Delete "${deleteTarget.name}" and all its folders and requests? This cannot be undone.`
              : deleteTarget.type === "folder"
              ? `Delete folder "${deleteTarget.name}" and all requests inside it? This cannot be undone.`
              : `Delete request "${deleteTarget.name}"? This cannot be undone.`
          }
          confirmLabel="Delete"
          destructive
          loading={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────────

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="12" height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)", transition: "transform 0.15s" }}
    >
      <polyline points="9 18 15 12 9 6" />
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

function FolderIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
}

function FolderPlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
      <line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
      <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
    </svg>
  );
}
