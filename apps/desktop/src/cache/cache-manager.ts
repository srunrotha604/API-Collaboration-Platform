import type { Collection, CollectionFolder, ApiRequest, ApiRequestListItem } from "@apihub/types";
import type { WorkspaceListItem } from "@apihub/api-client";
import * as cacheService from "./cache.service";

function flattenFolders(folders: CollectionFolder[]): CollectionFolder[] {
  const result: CollectionFolder[] = [];
  function walk(list: CollectionFolder[]) {
    for (const f of list) {
      result.push(f);
      if (f.children?.length) walk(f.children);
    }
  }
  walk(folders);
  return result;
}

function buildFolderTree(flat: Array<{ id: string; collectionId: string; parentFolderId: string | null; name: string; description: string | null }>): CollectionFolder[] {
  const map = new Map<string, CollectionFolder>();
  for (const f of flat) {
    map.set(f.id, {
      id: f.id,
      collectionId: f.collectionId,
      parentFolderId: f.parentFolderId,
      name: f.name,
      description: f.description,
      createdByUserId: "",
      createdAt: "",
      updatedAt: "",
      children: [],
    });
  }
  const roots: CollectionFolder[] = [];
  for (const f of flat) {
    const node = map.get(f.id)!;
    if (f.parentFolderId && map.has(f.parentFolderId)) {
      map.get(f.parentFolderId)!.children!.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export const cacheManager = {
  // ── Workspaces ──────────────────────────────────────────────────────────────

  async saveWorkspaces(userId: string, workspaces: WorkspaceListItem[]): Promise<void> {
    for (const w of workspaces) {
      await cacheService.upsertWorkspace(userId, {
        id: w.id,
        name: w.name,
        slug: w.slug,
        ownerId: w.ownerId,
        createdAt: w.createdAt,
      });
    }
    await cacheService.setCacheMeta(userId, "workspaces:last_sync", new Date().toISOString());
  },

  async getWorkspaces(userId: string): Promise<WorkspaceListItem[]> {
    const rows = await cacheService.getWorkspaces(userId);
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      ownerId: r.ownerId,
      createdAt: r.createdAt,
    }));
  },

  // ── Collections ─────────────────────────────────────────────────────────────

  async saveCollections(userId: string, workspaceId: string, collections: Collection[]): Promise<void> {
    for (const c of collections) {
      await cacheService.upsertCollection(userId, {
        id: c.id,
        workspaceId: c.workspaceId,
        name: c.name,
        description: c.description,
      });
    }
    await cacheService.setCacheMeta(userId, `workspace:${workspaceId}:last_sync`, new Date().toISOString());
  },

  async getCollections(userId: string, workspaceId: string): Promise<Collection[]> {
    const rows = await cacheService.getCollections(userId, workspaceId);
    return rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspaceId,
      name: r.name,
      description: r.description,
      createdByUserId: "",
      createdAt: "",
      updatedAt: "",
    }));
  },

  // ── Folders ─────────────────────────────────────────────────────────────────

  async saveFolders(userId: string, workspaceId: string, _collectionId: string, folders: CollectionFolder[]): Promise<void> {
    const flat = flattenFolders(folders);
    for (const f of flat) {
      await cacheService.upsertFolder(userId, workspaceId, {
        id: f.id,
        collectionId: f.collectionId,
        parentFolderId: f.parentFolderId,
        name: f.name,
        description: f.description,
      });
    }
  },

  async getFolders(userId: string, workspaceId: string, collectionId: string): Promise<CollectionFolder[]> {
    const rows = await cacheService.getFolders(userId, workspaceId, collectionId);
    return buildFolderTree(rows);
  },

  // ── Request list items ───────────────────────────────────────────────────────

  async saveRequestListItems(userId: string, workspaceId: string, requests: ApiRequestListItem[]): Promise<void> {
    for (const r of requests) {
      await cacheService.upsertRequestListItem(userId, workspaceId, {
        id: r.id,
        collectionId: r.collectionId,
        folderId: r.folderId,
        name: r.name,
        method: r.method,
        url: r.url,
        updatedAt: r.updatedAt,
      });
    }
  },

  async getRequestListItems(
    userId: string,
    workspaceId: string,
    collectionId: string,
    folderId: string | null,
  ): Promise<ApiRequestListItem[]> {
    const rows = await cacheService.getRequestListItems(userId, workspaceId, collectionId, folderId);
    return rows.map((r) => ({
      id: r.id,
      collectionId: r.collectionId,
      folderId: r.folderId,
      name: r.name,
      method: r.method as ApiRequestListItem["method"],
      url: r.url,
      updatedAt: r.updatedAt,
    }));
  },

  // ── Full request ─────────────────────────────────────────────────────────────

  async saveFullRequest(userId: string, workspaceId: string, request: ApiRequest): Promise<void> {
    // Reject stale snapshots: if a newer version is already cached, don't downgrade it
    const existing = await cacheService.getFullRequest(userId, workspaceId, request.id);
    if (existing?.data) {
      try {
        const cached = JSON.parse(existing.data) as { version?: number };
        if (typeof cached.version === "number" && cached.version > request.version) return;
      } catch { /* JSON parse failure — proceed with update */ }
    }
    await cacheService.upsertFullRequest(userId, workspaceId, request as unknown as Record<string, unknown> & { id: string; collectionId: string; folderId: string | null });
  },

  async getFullRequest(userId: string, workspaceId: string, requestId: string): Promise<ApiRequest | null> {
    const row = await cacheService.getFullRequest(userId, workspaceId, requestId);
    if (!row) return null;
    try {
      return JSON.parse(row.data) as ApiRequest;
    } catch {
      return null;
    }
  },

  // ── Prune stale records ──────────────────────────────────────────────────────

  async pruneCollections(userId: string, workspaceId: string, serverIds: string[]): Promise<void> {
    await cacheService.deleteCollectionsNotIn(userId, workspaceId, serverIds);
  },

  async pruneFolders(userId: string, workspaceId: string, collectionId: string, serverFolderIds: string[]): Promise<void> {
    await cacheService.deleteFoldersNotIn(userId, workspaceId, collectionId, serverFolderIds);
  },

  // ── Timestamps ───────────────────────────────────────────────────────────────

  async getWorkspaceCacheTimestamp(userId: string, workspaceId: string): Promise<Date | null> {
    const val = await cacheService.getCacheMeta(userId, `workspace:${workspaceId}:last_sync`);
    return val ? new Date(val) : null;
  },

  // ── Logout cleanup ───────────────────────────────────────────────────────────

  async clearUserCache(userId: string): Promise<void> {
    await cacheService.clearUserCache(userId);
  },
};
