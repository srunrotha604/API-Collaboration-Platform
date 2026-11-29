import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { workspaceSyncService } from "../collaboration/workspace-sync.service";
import { useWorkspace } from "./WorkspaceContext";
import type { SyncEvent, SyncStatus } from "../collaboration/sync.types";

interface WorkspaceSyncContextValue {
  syncStatus: SyncStatus;
  /** Subscribe to incoming workspace sync events. Returns an unsubscribe function. */
  subscribe: (handler: (event: SyncEvent) => void) => () => void;
  /** Register a callback that fires once after every successful reconnection. */
  onReconnected: (handler: () => void) => () => void;
  /** Call after saving a request so its echoed RequestUpdated event is suppressed. */
  trackSave: (requestId: string) => void;
}

const WorkspaceSyncContext = createContext<WorkspaceSyncContextValue | null>(null);

export function WorkspaceSyncProvider({ children }: { children: ReactNode }) {
  const { selectedWorkspaceId } = useWorkspace();

  const [syncStatus, setSyncStatus] = useState<SyncStatus>(
    workspaceSyncService.getStatus(),
  );

  // Initialize once and subscribe to status changes
  useEffect(() => {
    workspaceSyncService.initialize();
    return workspaceSyncService.onStatus(setSyncStatus);
  }, []);

  // Keep the service aware of the active workspace for event filtering
  useEffect(() => {
    workspaceSyncService.setWorkspace(selectedWorkspaceId);
  }, [selectedWorkspaceId]);

  // Stable function references — these never change between renders
  const subscribe = useCallback(
    (handler: (event: SyncEvent) => void) => workspaceSyncService.onEvent(handler),
    [],
  );

  const onReconnected = useCallback(
    (handler: () => void) => workspaceSyncService.onReconnected(handler),
    [],
  );

  const trackSave = useCallback(
    (requestId: string) => workspaceSyncService.trackSave(requestId),
    [],
  );

  const value = useMemo<WorkspaceSyncContextValue>(
    () => ({ syncStatus, subscribe, onReconnected, trackSave }),
    [syncStatus, subscribe, onReconnected, trackSave],
  );

  return (
    <WorkspaceSyncContext.Provider value={value}>
      {children}
    </WorkspaceSyncContext.Provider>
  );
}

export function useWorkspaceSync(): WorkspaceSyncContextValue {
  const ctx = useContext(WorkspaceSyncContext);
  if (!ctx) throw new Error("useWorkspaceSync must be used inside WorkspaceSyncProvider");
  return ctx;
}
