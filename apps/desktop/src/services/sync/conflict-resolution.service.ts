export type ConflictType =
  | "version_mismatch"
  | "deleted_on_server"
  | "updated_on_server"
  | "account_mismatch";

export interface SyncConflict {
  id: string;
  workspaceId: string;
  resourceType: string;
  resourceId: string;
  conflictType: ConflictType;
  localVersion: string | null;
  serverVersion: string | null;
  detectedAt: string;
  resolvedAt: string | null;
  resolution: "keep_server" | "keep_local" | "manual_merge" | null;
}

type ConflictParams = Omit<SyncConflict, "id" | "detectedAt" | "resolvedAt" | "resolution"> & {
  userId: string;
};

class ConflictResolutionService {
  // Isolated per account: userId → (conflictId → SyncConflict)
  private readonly store = new Map<string, Map<string, SyncConflict>>();

  detectConflict(params: ConflictParams): SyncConflict {
    const conflict: SyncConflict = {
      id: crypto.randomUUID(),
      workspaceId: params.workspaceId,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      conflictType: params.conflictType,
      localVersion: params.localVersion,
      serverVersion: params.serverVersion,
      detectedAt: new Date().toISOString(),
      resolvedAt: null,
      resolution: null,
    };

    if (!this.store.has(params.userId)) {
      this.store.set(params.userId, new Map());
    }
    this.store.get(params.userId)!.set(conflict.id, conflict);
    return conflict;
  }

  getConflicts(userId: string, workspaceId: string): SyncConflict[] {
    const userMap = this.store.get(userId);
    if (!userMap) return [];
    return Array.from(userMap.values()).filter(
      (c) => c.workspaceId === workspaceId && c.resolvedAt === null,
    );
  }

  resolveConflict(
    userId: string,
    conflictId: string,
    resolution: SyncConflict["resolution"],
  ): void {
    const conflict = this.store.get(userId)?.get(conflictId);
    if (!conflict) return;
    this.store.get(userId)!.set(conflictId, {
      ...conflict,
      resolvedAt: new Date().toISOString(),
      resolution,
    });
  }

  clearResolvedConflicts(userId: string): void {
    const userMap = this.store.get(userId);
    if (!userMap) return;
    for (const [id, conflict] of userMap) {
      if (conflict.resolvedAt !== null) userMap.delete(id);
    }
  }

  clearUserConflicts(userId: string): void {
    this.store.delete(userId);
  }
}

export const conflictResolutionService = new ConflictResolutionService();
