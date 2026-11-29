import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { syncManagerService } from "../services/sync/sync-manager.service";
import type { SyncMetadata } from "../services/sync/sync-manager.types";
import { useAuth } from "../app/providers/AuthProvider";
import { useWorkspace } from "./WorkspaceContext";
import { useWorkspaceSync } from "./WorkspaceSyncContext";
import { useNetwork } from "./NetworkContext";

interface SyncManagerContextValue {
  /** Trigger a sync for a specific workspace. Force=true bypasses the recency check. */
  syncWorkspace: (workspaceId: string, force?: boolean) => void;
  /** Sync all known workspaces (active one first). */
  syncAllWorkspaces: () => void;
  /** Current sync status for the given workspace, or null if never synced. */
  getSyncStatus: (workspaceId: string) => SyncMetadata | null;
  /** Live sync status for the currently active workspace. */
  activeSyncStatus: SyncMetadata | null;
}

const SyncManagerContext = createContext<SyncManagerContextValue | null>(null);

export function SyncManagerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { selectedWorkspaceId, workspaces } = useWorkspace();
  const { onReconnected, subscribe } = useWorkspaceSync();
  const { networkStatus } = useNetwork();

  const [activeSyncStatus, setActiveSyncStatus] = useState<SyncMetadata | null>(null);
  const prevNetworkStatus = useRef(networkStatus);

  // Keep the service's userId in sync
  useEffect(() => {
    if (user) syncManagerService.setUserId(user.userId);
  }, [user]);

  // Sync the active workspace when it first becomes selected or user changes
  useEffect(() => {
    if (selectedWorkspaceId && user) {
      syncManagerService.scheduleSync(selectedWorkspaceId, 0);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWorkspaceId, user?.userId]);

  // Reconnect: sync active workspace first, then background-sync others
  useEffect(() => {
    return onReconnected(() => {
      if (selectedWorkspaceId) {
        syncManagerService.scheduleSync(selectedWorkspaceId, 0);
      }
      const otherIds = workspaces.map((w) => w.id).filter((id) => id !== selectedWorkspaceId);
      let delay = 1_000;
      for (const id of otherIds) {
        syncManagerService.scheduleSync(id, delay);
        delay += 500;
      }
    });
  }, [onReconnected, selectedWorkspaceId, workspaces]);

  // Network recovery (offline → online): trigger sync if SignalR hasn't reconnected yet
  useEffect(() => {
    const wasOffline = prevNetworkStatus.current !== "online";
    prevNetworkStatus.current = networkStatus;
    if (networkStatus === "online" && wasOffline && selectedWorkspaceId) {
      syncManagerService.scheduleSync(selectedWorkspaceId, 500);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [networkStatus]);

  // SignalR events → update cache for collection-level changes
  useEffect(() => {
    if (!user || !selectedWorkspaceId) return;
    return subscribe((event) => {
      const wsId = (event.payload as { workspaceId: string }).workspaceId;
      // Schedule a debounced sync when collection structure changes arrive
      if (
        event.type === "CollectionCreated" ||
        event.type === "CollectionUpdated" ||
        event.type === "CollectionDeleted" ||
        event.type === "FolderCreated" ||
        event.type === "FolderUpdated" ||
        event.type === "FolderMoved" ||
        event.type === "FolderDeleted"
      ) {
        // Schedule with a small delay to let the UI update first and coalesce bursts
        syncManagerService.scheduleSync(wsId, 500);
      }
    });
  }, [subscribe, user, selectedWorkspaceId]);

  // Track live status for the active workspace
  useEffect(() => {
    if (!selectedWorkspaceId) {
      setActiveSyncStatus(null);
      return;
    }
    setActiveSyncStatus(syncManagerService.getSyncStatus(selectedWorkspaceId));
    return syncManagerService.onStatus(selectedWorkspaceId, (meta) => {
      setActiveSyncStatus(meta);
    });
  }, [selectedWorkspaceId]);

  const syncWorkspace = useCallback((workspaceId: string, force = false) => {
    void syncManagerService.syncWorkspace(workspaceId, force);
  }, []);

  const syncAllWorkspaces = useCallback(() => {
    const ids = workspaces.map((w) => w.id);
    void syncManagerService.syncAllWorkspaces(ids);
  }, [workspaces]);

  const getSyncStatus = useCallback((workspaceId: string) => {
    return syncManagerService.getSyncStatus(workspaceId);
  }, []);

  const value = useMemo<SyncManagerContextValue>(
    () => ({ syncWorkspace, syncAllWorkspaces, getSyncStatus, activeSyncStatus }),
    [syncWorkspace, syncAllWorkspaces, getSyncStatus, activeSyncStatus],
  );

  return (
    <SyncManagerContext.Provider value={value}>
      {children}
    </SyncManagerContext.Provider>
  );
}

export function useSyncManager(): SyncManagerContextValue {
  const ctx = useContext(SyncManagerContext);
  if (!ctx) throw new Error("useSyncManager must be used inside SyncManagerProvider");
  return ctx;
}
