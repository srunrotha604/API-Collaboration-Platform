export interface SyncMetadata {
  userId: string;
  workspaceId: string;
  resourceType: string;
  lastSyncedAt: string | null;
  serverVersion: string | null;
  status: "idle" | "syncing" | "success" | "error";
  lastError: string | null;
}
