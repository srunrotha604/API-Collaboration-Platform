"use client";

import { RequestExecutionPane } from "@/features/requests/RequestExecutionPane";
import { collectionService, requestService } from "@/lib/api";
import type { ImportProgress } from "@/lib/collection-io";
import { exportCollection, importCollectionFromFile } from "@/lib/collection-io";
import type { ApiRequestListItem, Collection, CollectionFolder, HttpMethod } from "@apihub/types";
import { ConfirmDialog } from "@apihub/ui";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CollectionAnalyticsDashboard } from "./CollectionAnalyticsDashboard";
import { useRealtime } from "@/providers/RealtimeProvider";
import type {
  CollectionCreatedPayload,
  CollectionUpdatedPayload,
  CollectionDeletedPayload,
  FolderCreatedPayload,
  FolderUpdatedPayload,
  FolderMovedPayload,
  FolderDeletedPayload,
  RequestCreatedPayload,
  RequestUpdatedPayload,
  RequestDeletedPayload,
  RequestMovedPayload,
  RequestReorderedPayload,
} from "@/lib/signalr/realtime-event-types";
import "./CollectionExplorer.css";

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
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [data, setData] = useState<Record<string, CollectionData>>({});

  const [selected, setSelected] = useState<SelectedRequest | null>(null);
  const [mobileView, setMobileView] = useState<"tree" | "pane">("tree");

  // Search/filter
  const [searchQuery, setSearchQuery] = useState("");

  // URL restore — runs once after collections finish loading
  const restoredRef = useRef(false);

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

  // ── Analytics ───────────────────────────────────────────────────────────────
  const [analyticsCol, setAnalyticsCol] = useState<{ id: string; name: string } | null>(null);

  // ── Collection import / export ──────────────────────────────────────────────
  const [ioProgress, setIoProgress] = useState<string | null>(null);
  const [ioError, setIoError] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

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

  // ── Real-time sync ───────────────────────────────────────────────────────────

  const { connection } = useRealtime();

  // Keep latest mutable values accessible inside the subscription closure
  // without making them effect dependencies (they change frequently).
  const expandedRef = useRef<Set<string>>(expanded);
  expandedRef.current = expanded;
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  // Force-reload collection tree from server (bypasses `loaded` guard).
  const reloadCollectionContent = useCallback(
    async (collectionId: string) => {
      const [folders, rootRequests] = await Promise.all([
        collectionService
          .getFolders(workspaceId, collectionId)
          .catch(() => [] as CollectionFolder[]),
        requestService
          .listRoot(workspaceId, collectionId)
          .catch(() => [] as ApiRequestListItem[]),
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
    },
    [workspaceId]
  );

  useEffect(() => {
    if (!connection) return;

    // ── Presence / reconnect ────────────────────────────────────────────────
    connection.onreconnected(() => {
      void load();
    });

    // ── Collection events ───────────────────────────────────────────────────
    function onCollectionCreated(evt: CollectionCreatedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      setCollections((prev) => {
        if (prev.some((c) => c.id === evt.collectionId)) return prev;
        return [
          ...prev,
          {
            id: evt.collectionId,
            workspaceId: evt.workspaceId,
            name: evt.name,
            description: evt.description,
            createdByUserId: evt.createdByUserId,
            createdAt: evt.createdAt,
            updatedAt: evt.createdAt,
          },
        ];
      });
    }

    function onCollectionUpdated(evt: CollectionUpdatedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      setCollections((prev) =>
        prev.map((c) =>
          c.id === evt.collectionId
            ? { ...c, name: evt.name, description: evt.description, updatedAt: evt.updatedAt }
            : c
        )
      );
      setSelected((s) =>
        s?.collectionId === evt.collectionId
          ? { ...s, collectionName: evt.name }
          : s
      );
    }

    function onCollectionDeleted(evt: CollectionDeletedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      const colId = evt.collectionId;
      setCollections((prev) => prev.filter((c) => c.id !== colId));
      setData((prev) => { const n = { ...prev }; delete n[colId]; return n; });
      setExpanded((prev) => { const n = new Set(prev); n.delete(colId); return n; });
      setSelected((s) => {
        if (s?.collectionId === colId) {
          router.replace(pathnameRef.current, { scroll: false });
          return null;
        }
        return s;
      });
    }

    // ── Folder events ───────────────────────────────────────────────────────
    function onFolderCreated(evt: FolderCreatedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        const newFolder: CollectionFolder = {
          id: evt.folderId,
          collectionId: evt.collectionId,
          parentFolderId: evt.parentFolderId,
          name: evt.name,
          description: evt.description,
          createdByUserId: evt.createdByUserId,
          createdAt: evt.createdAt,
          updatedAt: evt.createdAt,
          children: [],
        };
        const updatedFolders = evt.parentFolderId
          ? insertFolderInTree(d.folders, evt.parentFolderId, newFolder)
          : [...d.folders, newFolder];
        return { ...prev, [evt.collectionId]: { ...d, folders: updatedFolders } };
      });
    }

    function onFolderUpdated(evt: FolderUpdatedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        return {
          ...prev,
          [evt.collectionId]: {
            ...d,
            folders: updateFolderInTree(d.folders, evt.folderId, { name: evt.name }),
          },
        };
      });
    }

    function onFolderMoved(evt: FolderMovedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      // Tree structure changed — force reload if the collection is currently visible.
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        return { ...prev, [evt.collectionId]: { ...d, loaded: false } };
      });
      if (expandedRef.current.has(evt.collectionId)) {
        void reloadCollectionContent(evt.collectionId);
      }
    }

    function onFolderDeleted(evt: FolderDeletedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      const deletedIds = new Set(evt.deletedFolderIds ?? [evt.folderId]);
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        const prunedFolderReqs: Record<string, ApiRequestListItem[] | undefined> = {};
        for (const [fid, reqs] of Object.entries(d.folderRequests)) {
          if (!deletedIds.has(fid)) prunedFolderReqs[fid] = reqs;
        }
        return {
          ...prev,
          [evt.collectionId]: {
            ...d,
            folders: removeFolderFromTree(d.folders, evt.folderId),
            folderRequests: prunedFolderReqs,
          },
        };
      });
      setExpandedFolders((prev) => {
        const n = new Set(prev);
        for (const id of deletedIds) n.delete(id);
        return n;
      });
      setSelected((s) => {
        if (s?.request.folderId && deletedIds.has(s.request.folderId)) {
          router.replace(pathnameRef.current, { scroll: false });
          return null;
        }
        return s;
      });
    }

    // ── Request events ──────────────────────────────────────────────────────
    function onRequestCreated(evt: RequestCreatedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      const req: ApiRequestListItem = {
        id: evt.requestId,
        collectionId: evt.collectionId,
        folderId: evt.folderId,
        name: evt.name,
        method: evt.method as HttpMethod,
        url: evt.url,
        updatedAt: evt.createdAt,
      };
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        if (!evt.folderId) {
          if (d.rootRequests.some((r) => r.id === req.id)) return prev;
          return { ...prev, [evt.collectionId]: { ...d, rootRequests: [...d.rootRequests, req] } };
        }
        const existing = d.folderRequests[evt.folderId];
        if (existing === undefined) return prev;
        if (existing.some((r) => r.id === req.id)) return prev;
        return {
          ...prev,
          [evt.collectionId]: {
            ...d,
            folderRequests: { ...d.folderRequests, [evt.folderId]: [...existing, req] },
          },
        };
      });
    }

    function onRequestUpdated(evt: RequestUpdatedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      const patch = {
        name: evt.name,
        method: evt.method as HttpMethod,
        url: evt.url,
        updatedAt: evt.updatedAt,
      };
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        let updatedRoot = d.rootRequests;
        let updatedFolderReqs = d.folderRequests;
        if (!evt.folderId) {
          updatedRoot = d.rootRequests.map((r) =>
            r.id === evt.requestId ? { ...r, ...patch } : r
          );
        } else if (d.folderRequests[evt.folderId]) {
          updatedFolderReqs = {
            ...d.folderRequests,
            [evt.folderId]: d.folderRequests[evt.folderId]!.map((r) =>
              r.id === evt.requestId ? { ...r, ...patch } : r
            ),
          };
        }
        return {
          ...prev,
          [evt.collectionId]: { ...d, rootRequests: updatedRoot, folderRequests: updatedFolderReqs },
        };
      });
      setSelected((s) =>
        s?.request.id === evt.requestId ? { ...s, request: { ...s.request, ...patch } } : s
      );
    }

    function onRequestDeleted(evt: RequestDeletedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        const prunedFolderReqs: Record<string, ApiRequestListItem[] | undefined> = {};
        for (const [fid, reqs] of Object.entries(d.folderRequests)) {
          prunedFolderReqs[fid] = reqs?.filter((r) => r.id !== evt.requestId);
        }
        return {
          ...prev,
          [evt.collectionId]: {
            ...d,
            rootRequests: d.rootRequests.filter((r) => r.id !== evt.requestId),
            folderRequests: prunedFolderReqs,
          },
        };
      });
      setSelected((s) => {
        if (s?.request.id === evt.requestId) {
          router.replace(pathnameRef.current, { scroll: false });
          return null;
        }
        return s;
      });
    }

    function onRequestMoved(evt: RequestMovedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        return { ...prev, [evt.collectionId]: { ...d, loaded: false } };
      });
      if (expandedRef.current.has(evt.collectionId)) {
        void reloadCollectionContent(evt.collectionId);
      }
    }

    function onRequestReordered(evt: RequestReorderedPayload) {
      if (evt.workspaceId !== workspaceId) return;
      setData((prev) => {
        const d = prev[evt.collectionId];
        if (!d?.loaded) return prev;
        if (!evt.folderId) {
          const ordered = evt.orderedRequestIds
            .map((id) => d.rootRequests.find((r) => r.id === id))
            .filter(Boolean) as ApiRequestListItem[];
          const extra = d.rootRequests.filter(
            (r) => !evt.orderedRequestIds.includes(r.id)
          );
          return {
            ...prev,
            [evt.collectionId]: { ...d, rootRequests: [...ordered, ...extra] },
          };
        }
        const existing = d.folderRequests[evt.folderId];
        if (!existing) return prev;
        const ordered = evt.orderedRequestIds
          .map((id) => existing.find((r) => r.id === id))
          .filter(Boolean) as ApiRequestListItem[];
        const extra = existing.filter(
          (r) => !evt.orderedRequestIds.includes(r.id)
        );
        return {
          ...prev,
          [evt.collectionId]: {
            ...d,
            folderRequests: {
              ...d.folderRequests,
              [evt.folderId]: [...ordered, ...extra],
            },
          },
        };
      });
    }

    connection.on("CollectionCreated", onCollectionCreated);
    connection.on("CollectionUpdated", onCollectionUpdated);
    connection.on("CollectionDeleted", onCollectionDeleted);
    connection.on("FolderCreated", onFolderCreated);
    connection.on("FolderUpdated", onFolderUpdated);
    connection.on("FolderMoved", onFolderMoved);
    connection.on("FolderDeleted", onFolderDeleted);
    connection.on("RequestCreated", onRequestCreated);
    connection.on("RequestUpdated", onRequestUpdated);
    connection.on("RequestDeleted", onRequestDeleted);
    connection.on("RequestMoved", onRequestMoved);
    connection.on("RequestReordered", onRequestReordered);

    return () => {
      connection.off("CollectionCreated", onCollectionCreated);
      connection.off("CollectionUpdated", onCollectionUpdated);
      connection.off("CollectionDeleted", onCollectionDeleted);
      connection.off("FolderCreated", onFolderCreated);
      connection.off("FolderUpdated", onFolderUpdated);
      connection.off("FolderMoved", onFolderMoved);
      connection.off("FolderDeleted", onFolderDeleted);
      connection.off("RequestCreated", onRequestCreated);
      connection.off("RequestUpdated", onRequestUpdated);
      connection.off("RequestDeleted", onRequestDeleted);
      connection.off("RequestMoved", onRequestMoved);
      connection.off("RequestReordered", onRequestReordered);
    };
  }, [connection, workspaceId, router, load, reloadCollectionContent]);

  // ── URL restore: once collections are loaded, restore selected request from URL ──

  useEffect(() => {
    if (loading || restoredRef.current) return;
    restoredRef.current = true;

    const cid = searchParams.get("cid");
    const rid = searchParams.get("request");
    if (!cid || !rid) return;

    async function restore() {
      try {
        const req = await requestService.getById(workspaceId, cid!, rid!);
        const col = collections.find((c) => c.id === cid);
        if (!col) {
          // Collection not in this workspace
          router.replace(pathname, { scroll: false });
          return;
        }
        setSelected({
          request: {
            id: req.id,
            collectionId: req.collectionId,
            folderId: req.folderId,
            name: req.name,
            method: req.method,
            url: req.url,
            updatedAt: req.updatedAt,
          },
          collectionId: cid!,
          collectionName: col.name,
        });
        // Expand the collection so the user can see context
        setExpanded((prev) => { const n = new Set(prev); n.add(cid!); return n; });
        void loadCollectionContent(cid!);
      } catch {
        // Request deleted or doesn't belong to this workspace — clear URL
        router.replace(pathname, { scroll: false });
      }
    }
    void restore();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // ── Select request and write URL ────────────────────────────────────────────

  function selectRequest(req: ApiRequestListItem, collectionId: string, collectionName: string) {
    setAnalyticsCol(null);
    setSelected({ request: req, collectionId, collectionName });
    setMobileView("pane");
    router.replace(`${pathname}?cid=${encodeURIComponent(collectionId)}&request=${encodeURIComponent(req.id)}`, { scroll: false });
  }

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
        if (selected?.collectionId === deleteTarget.id) {
          setSelected(null);
          router.replace(pathname, { scroll: false });
        }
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
        if (selected?.request.id === deleteTarget.id) {
          setSelected(null);
          router.replace(pathname, { scroll: false });
        }
      }
    } catch { /* silent */ }
    setDeleting(false);
    setDeleteTarget(null);
  }

  // ── Search filter ───────────────────────────────────────────────────────────

  const q = searchQuery.trim().toLowerCase();

  const filteredCollections = q
    ? collections.filter((col) => {
        if (col.name.toLowerCase().includes(q)) return true;
        const colData = data[col.id];
        if (!colData?.loaded) return false;
        if (colData.rootRequests.some((r) =>
          r.name.toLowerCase().includes(q) || r.method.toLowerCase().includes(q) || r.url.toLowerCase().includes(q)
        )) return true;
        return Object.values(colData.folderRequests).some((reqs) =>
          reqs?.some((r) =>
            r.name.toLowerCase().includes(q) || r.method.toLowerCase().includes(q) || r.url.toLowerCase().includes(q)
          )
        );
      })
    : collections;

  // ── Render ────────────────────────────────────────────────────────────────

  function renderRequests(reqs: ApiRequestListItem[], colId: string, colName: string, depth: number) {
    const visible = q
      ? reqs.filter((r) =>
          r.name.toLowerCase().includes(q) || r.method.toLowerCase().includes(q) || r.url.toLowerCase().includes(q)
        )
      : reqs;
    return visible.map((r) => (
      <div
        key={r.id}
        role="button"
        tabIndex={0}
        className={`ce-req${selected?.request.id === r.id ? " ce-req--active" : ""}`}
        style={{ paddingLeft: 20 + depth * 16 }}
        onClick={() => selectRequest(r, colId, colName)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") selectRequest(r, colId, colName); }}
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
      </div>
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
              aria-expanded={isOpen}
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

  // ── Collection IO ────────────────────────────────────────────────────────────

  async function handleExportCollection(col: Collection) {
    setIoError(null);
    setIoProgress("Preparing export…");
    try {
      await exportCollection(workspaceId, col, (msg) => setIoProgress(msg));
      setIoProgress(null);
    } catch (err) {
      setIoError(err instanceof Error ? err.message : "Export failed.");
      setIoProgress(null);
    }
  }

  async function handleImportFromFile(file: File) {
    setIoError(null);
    setIoProgress("Reading file…");
    try {
      const created = await importCollectionFromFile(
        workspaceId,
        file,
        (p: ImportProgress) => setIoProgress(`Importing ${p.current}… (${p.done}/${p.total})`)
      );
      setIoProgress(null);
      await load();
      // Expand the newly imported collection
      setExpanded((prev) => new Set([...prev, created.id]));
    } catch (err) {
      setIoError(err instanceof Error ? err.message : "Import failed.");
      setIoProgress(null);
    } finally {
      if (importFileRef.current) importFileRef.current.value = "";
    }
  }

  // ── Tree sidebar ────────────────────────────────────────────────────────────

  const tree = (
    <div className="ce-tree">
      <div className="ce-tree__header">
        <span className="ce-tree__title">Collections</span>
        <div className="ce-tree__header-actions">
          <input
            ref={importFileRef}
            type="file"
            accept=".json"
            style={{ display: "none" }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFromFile(file);
            }}
          />
          <button
            type="button"
            className="ce-icon-btn"
            title="Import Postman collection (.json)"
            disabled={!!ioProgress}
            onClick={() => importFileRef.current?.click()}
          >
            <UploadIcon />
          </button>
          <button
            type="button"
            className="ce-tree__new-btn"
            title="New collection"
            onClick={() => { setShowNewCol(true); setNewColName(""); setNewColDesc(""); setNewColErr(null); }}
          >
            <PlusIcon /> New
          </button>
        </div>
      </div>

      {ioError && <div className="ce-io-error">{ioError} <button type="button" onClick={() => setIoError(null)}>✕</button></div>}
      {ioProgress && <div className="ce-io-progress"><div className="ce-spinner-sm" /> {ioProgress}</div>}

      <div className="ce-search">
        <SearchIcon />
        <input
          className="ce-search__input"
          type="text"
          placeholder="Filter collections and requests…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {searchQuery && (
          <button
            type="button"
            className="ce-search__clear"
            onClick={() => setSearchQuery("")}
            aria-label="Clear search"
          >
            ✕
          </button>
        )}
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

      {!loading && !error && q && filteredCollections.length === 0 && (
        <div className="ce-empty">
          <p style={{ fontSize: "13px" }}>No results for &ldquo;{searchQuery}&rdquo;</p>
        </div>
      )}

      {!loading && !error && filteredCollections.map((col) => {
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
                <button type="button" className="ce-icon-btn" title="Export as Postman collection"
                  disabled={!!ioProgress}
                  onClick={() => void handleExportCollection(col)}>
                  <DownloadIcon />
                </button>
                <button
                  type="button"
                  className={`ce-icon-btn${analyticsCol?.id === col.id ? " ce-icon-btn--active" : ""}`}
                  title="View analytics"
                  onClick={() => {
                    if (analyticsCol?.id === col.id) {
                      setAnalyticsCol(null);
                      setMobileView("tree");
                    } else {
                      setSelected(null);
                      setAnalyticsCol({ id: col.id, name: col.name });
                      setMobileView("pane");
                      router.replace(pathname, { scroll: false });
                    }
                  }}
                >
                  <ChartIcon />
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

  // ── Right pane ───────────────────────────────────────────────────────────────

  const mobileBackBtn = (
    <button
      type="button"
      className="ce-mobile-back"
      onClick={() => setMobileView("tree")}
      aria-label="Back to collections"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="15 18 9 12 15 6" />
      </svg>
      Collections
    </button>
  );

  let pane: React.ReactNode;
  if (analyticsCol) {
    pane = (
      <div className="ce-pane ce-pane--analytics">
        {mobileBackBtn}
        <CollectionAnalyticsDashboard
          key={analyticsCol.id}
          workspaceId={workspaceId}
          collectionId={analyticsCol.id}
          collectionName={analyticsCol.name}
        />
      </div>
    );
  } else if (selected) {
    pane = (
      <div className="ce-pane ce-pane--request">
        {mobileBackBtn}
        {/* key resets execution state when the user switches to a different request */}
        <RequestExecutionPane
          key={selected.request.id}
          workspaceId={workspaceId}
          collectionId={selected.collectionId}
          requestId={selected.request.id}
          requestName={selected.request.name}
          method={selected.request.method}
          url={selected.request.url}
          collectionName={selected.collectionName}
        />
      </div>
    );
  } else {
    pane = (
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
  }

  // ── Root ───────────────────────────────────────────────────────────────────

  const mobileClass = mobileView === "pane" ? " ce-root--mobile-pane" : " ce-root--mobile-tree";

  return (
    <div className={`ce-root${mobileClass}`}>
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

function SearchIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10"/>
      <line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="14"/>
    </svg>
  );
}
