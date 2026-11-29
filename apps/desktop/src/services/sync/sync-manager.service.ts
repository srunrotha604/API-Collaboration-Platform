import { collectionService } from "../../lib/api";
import { cacheManager } from "../../cache/cache-manager";
import { runInTransaction } from "../../cache/cache.service";
import { performanceMonitor } from "../diagnostics/performance-monitor.service";
import type { SyncMetadata } from "./sync-manager.types";

const RECENT_SYNC_THRESHOLD_MS = 5 * 60 * 1000;

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string" && err) return err;
  if (err && typeof err === "object") {
    const e = err as Record<string, unknown>;
    if (typeof e.message === "string" && e.message) return e.message;
    if (typeof e.error === "string" && e.error) return e.error;
    if (typeof e.detail === "string" && e.detail) return e.detail;
    if (typeof e.title === "string" && e.title) return e.title;
  }
  return "Sync failed";
}
const BASE_RETRY_DELAY_MS = 2_000;
const MAX_RETRY_DELAY_MS = 60_000;
const MAX_RETRY_ATTEMPTS = 5;

type StatusHandler = (meta: SyncMetadata) => void;
type GlobalStatusHandler = (workspaceId: string, meta: SyncMetadata) => void;

class SyncManagerService {
  private userId = "";
  private readonly activeSyncs = new Map<string, AbortController>();
  private readonly syncMeta = new Map<string, SyncMetadata>();
  private readonly retryAttempts = new Map<string, number>();
  private readonly retryTimeouts = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly statusHandlers = new Map<string, Set<StatusHandler>>();
  private readonly globalHandlers = new Set<GlobalStatusHandler>();
  // Track when data was last successfully applied per workspace to drop out-of-order responses
  private readonly appliedAt = new Map<string, number>();

  setUserId(userId: string): void {
    if (userId !== this.userId) {
      this.clearAll();
    }
    this.userId = userId;
  }

  clearAll(): void {
    for (const controller of this.activeSyncs.values()) controller.abort();
    this.activeSyncs.clear();
    for (const t of this.retryTimeouts.values()) clearTimeout(t);
    this.retryTimeouts.clear();
    this.retryAttempts.clear();
    this.syncMeta.clear();
    this.appliedAt.clear();
  }

  async syncWorkspace(workspaceId: string, force = false): Promise<void> {
    if (!this.userId) return;
    if (this.activeSyncs.has(workspaceId)) return;

    this.clearRetry(workspaceId);

    if (!force) {
      const meta = this.syncMeta.get(workspaceId);
      if (meta?.status === "success" && meta.lastSyncedAt) {
        const age = Date.now() - new Date(meta.lastSyncedAt).getTime();
        if (age < RECENT_SYNC_THRESHOLD_MS) return;
      }
    }

    const controller = new AbortController();
    const syncStartedAt = Date.now();
    const stopSyncTimer = performanceMonitor.startSyncTimer(`workspace:${workspaceId.slice(0, 8)}`);
    this.activeSyncs.set(workspaceId, controller);
    this.setMeta(workspaceId, { status: "syncing", lastError: null });

    try {
      const collections = await collectionService.list(workspaceId);
      if (controller.signal.aborted) return;

      // Reject this response if a newer sync has already committed for this workspace
      if ((this.appliedAt.get(workspaceId) ?? 0) > syncStartedAt) return;

      // Save and prune in a transaction so the cache is never partially updated
      const serverCollectionIds = collections.map((c) => c.id);
      const userId = this.userId;
      await runInTransaction(async () => {
        await cacheManager.saveCollections(userId, workspaceId, collections);
        await cacheManager.pruneCollections(userId, workspaceId, serverCollectionIds);
      });
      if (controller.signal.aborted) return;

      // Fetch and cache folder tree per collection
      for (const col of collections) {
        if (controller.signal.aborted) return;
        try {
          const folders = await collectionService.getFolders(workspaceId, col.id);
          if (controller.signal.aborted) return;
          await cacheManager.saveFolders(this.userId, workspaceId, col.id, folders);
          const serverFolderIds = this.flattenFolderIds(folders);
          await cacheManager.pruneFolders(this.userId, workspaceId, col.id, serverFolderIds);
        } catch {
          // Non-critical — continue with remaining collections
        }
      }

      if (controller.signal.aborted) return;

      // Record completion only after all cache writes succeed
      this.appliedAt.set(workspaceId, Date.now());
      this.setMeta(workspaceId, {
        status: "success",
        lastSyncedAt: new Date().toISOString(),
        lastError: null,
      });
      this.retryAttempts.delete(workspaceId);
    } catch (err) {
      if (controller.signal.aborted) return;
      const errorMsg = extractErrorMessage(err);
      this.setMeta(workspaceId, { status: "error", lastError: errorMsg });
      const attempts = this.retryAttempts.get(workspaceId) ?? 0;
      if (attempts < MAX_RETRY_ATTEMPTS) {
        this.scheduleRetry(workspaceId);
      }
    } finally {
      stopSyncTimer();
      // Only remove this controller if it hasn't been replaced by a newer sync
      if (this.activeSyncs.get(workspaceId) === controller) {
        this.activeSyncs.delete(workspaceId);
      }
    }
  }

  async syncAllWorkspaces(workspaceIds: string[]): Promise<void> {
    if (workspaceIds.length === 0) return;
    // Sync the first workspace immediately (the active one), then the rest
    for (const id of workspaceIds) {
      await this.syncWorkspace(id);
    }
  }

  getSyncStatus(workspaceId: string): SyncMetadata | null {
    return this.syncMeta.get(workspaceId) ?? null;
  }

  cancelSync(workspaceId: string): void {
    this.activeSyncs.get(workspaceId)?.abort();
    this.activeSyncs.delete(workspaceId);
    this.clearRetry(workspaceId);
  }

  scheduleSync(workspaceId: string, delayMs = 0): void {
    this.clearRetry(workspaceId);
    if (delayMs <= 0) {
      void this.syncWorkspace(workspaceId, true);
    } else {
      const t = setTimeout(() => {
        this.retryTimeouts.delete(workspaceId);
        void this.syncWorkspace(workspaceId, true);
      }, delayMs);
      this.retryTimeouts.set(workspaceId, t);
    }
  }

  onStatus(workspaceId: string, handler: StatusHandler): () => void {
    if (!this.statusHandlers.has(workspaceId)) {
      this.statusHandlers.set(workspaceId, new Set());
    }
    this.statusHandlers.get(workspaceId)!.add(handler);
    return () => this.statusHandlers.get(workspaceId)?.delete(handler);
  }

  onAnyStatus(handler: GlobalStatusHandler): () => void {
    this.globalHandlers.add(handler);
    return () => this.globalHandlers.delete(handler);
  }

  private setMeta(workspaceId: string, patch: Partial<SyncMetadata>): void {
    const existing: SyncMetadata = this.syncMeta.get(workspaceId) ?? {
      userId: this.userId,
      workspaceId,
      resourceType: "workspace",
      lastSyncedAt: null,
      serverVersion: null,
      status: "idle",
      lastError: null,
    };
    const updated: SyncMetadata = { ...existing, ...patch, userId: this.userId, workspaceId };
    this.syncMeta.set(workspaceId, updated);
    this.statusHandlers.get(workspaceId)?.forEach((h) => h(updated));
    this.globalHandlers.forEach((h) => h(workspaceId, updated));
  }

  private clearRetry(workspaceId: string): void {
    const t = this.retryTimeouts.get(workspaceId);
    if (t !== undefined) {
      clearTimeout(t);
      this.retryTimeouts.delete(workspaceId);
    }
  }

  private scheduleRetry(workspaceId: string): void {
    const attempt = (this.retryAttempts.get(workspaceId) ?? 0) + 1;
    this.retryAttempts.set(workspaceId, attempt);
    const delay = Math.min(BASE_RETRY_DELAY_MS * 2 ** (attempt - 1), MAX_RETRY_DELAY_MS);
    const t = setTimeout(() => {
      this.retryTimeouts.delete(workspaceId);
      void this.syncWorkspace(workspaceId, true);
    }, delay);
    this.retryTimeouts.set(workspaceId, t);
  }

  private flattenFolderIds(folders: Array<{ id: string; children?: Array<{ id: string }> }>): string[] {
    const ids: string[] = [];
    const walk = (list: typeof folders) => {
      for (const f of list) {
        ids.push(f.id);
        if (f.children?.length) walk(f.children as typeof folders);
      }
    };
    walk(folders);
    return ids;
  }
}

export const syncManagerService = new SyncManagerService();
