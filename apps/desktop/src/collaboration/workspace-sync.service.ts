import { notificationConnection } from "../notifications/notification-connection";
import { NotificationEvents } from "../notifications/notification-events";
import type { SyncEvent, SyncStatus } from "./sync.types";

type SyncEventHandler = (event: SyncEvent) => void;
type StatusHandler    = (status: SyncStatus) => void;
type ReconnectHandler = () => void;

const SAVE_COOLDOWN_MS = 10_000;

class WorkspaceSyncService {
  private currentWorkspaceId: string | null = null;
  private status: SyncStatus = "disconnected";
  private initialized = false;

  private readonly statusHandlers    = new Set<StatusHandler>();
  private readonly eventHandlers     = new Set<SyncEventHandler>();
  private readonly reconnectHandlers = new Set<ReconnectHandler>();

  // requestId → timestamp of last local save (suppress echo events)
  private readonly recentSaves = new Map<string, number>();

  initialize(): void {
    if (this.initialized) return;
    this.initialized = true;

    // Track connection → sync status and trigger reconnect refresh
    let prevConnStatus = notificationConnection.getStatus();

    notificationConnection.onStatusChange((connStatus) => {
      const wasReconnecting = prevConnStatus === "reconnecting";
      prevConnStatus = connStatus;

      if (connStatus === "connected") {
        if (wasReconnecting) {
          this.setStatus("syncing");
          this.reconnectHandlers.forEach((h) => h());
          setTimeout(() => this.setStatus("synced"), 1_500);
        } else {
          this.setStatus("synced");
        }
      } else if (connStatus === "reconnecting") {
        this.setStatus("reconnecting");
      } else if (connStatus === "connecting") {
        this.setStatus("syncing");
      } else {
        this.setStatus("disconnected");
      }
    });

    // Align with current connection state at initialization time
    const initial = notificationConnection.getStatus();
    this.setStatus(
      initial === "connected"    ? "synced"
      : initial === "reconnecting" ? "reconnecting"
      : "disconnected",
    );

    // Register handlers for all 12 collaboration event types
    this.sub(NotificationEvents.CollectionCreated,  (p) => this.emit({ type: "CollectionCreated",  payload: p as never }));
    this.sub(NotificationEvents.CollectionUpdated,  (p) => this.emit({ type: "CollectionUpdated",  payload: p as never }));
    this.sub(NotificationEvents.CollectionDeleted,  (p) => this.emit({ type: "CollectionDeleted",  payload: p as never }));
    this.sub(NotificationEvents.FolderCreated,      (p) => this.emit({ type: "FolderCreated",      payload: p as never }));
    this.sub(NotificationEvents.FolderUpdated,      (p) => this.emit({ type: "FolderUpdated",      payload: p as never }));
    this.sub(NotificationEvents.FolderMoved,        (p) => this.emit({ type: "FolderMoved",        payload: p as never }));
    this.sub(NotificationEvents.FolderDeleted,      (p) => this.emit({ type: "FolderDeleted",      payload: p as never }));
    this.sub(NotificationEvents.RequestCreated,     (p) => this.emit({ type: "RequestCreated",     payload: p as never }));
    this.sub(NotificationEvents.RequestUpdated,     (p) => this.emit({ type: "RequestUpdated",     payload: p as never }));
    this.sub(NotificationEvents.RequestDeleted,     (p) => this.emit({ type: "RequestDeleted",     payload: p as never }));
    this.sub(NotificationEvents.RequestMoved,       (p) => this.emit({ type: "RequestMoved",       payload: p as never }));
    this.sub(NotificationEvents.RequestReordered,   (p) => this.emit({ type: "RequestReordered",   payload: p as never }));
  }

  private sub(event: string, handler: (payload: unknown) => void): void {
    notificationConnection.on(event, handler as (...args: unknown[]) => void);
  }

  private setStatus(status: SyncStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.statusHandlers.forEach((h) => h(status));
  }

  private emit(event: SyncEvent): void {
    // Drop events for workspaces we are not currently tracking
    const { workspaceId } = event.payload as { workspaceId: string };
    if (this.currentWorkspaceId && workspaceId !== this.currentWorkspaceId) return;

    // Suppress echoes of the current user's own saves
    if (event.type === "RequestUpdated" && this.isRecentSave(event.payload.requestId)) return;

    this.eventHandlers.forEach((h) => h(event));
  }

  // ── Public API ──────────────────────────────────────────────────────────────

  setWorkspace(id: string | null): void {
    this.currentWorkspaceId = id;
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  onStatus(handler: StatusHandler): () => void {
    this.statusHandlers.add(handler);
    return () => this.statusHandlers.delete(handler);
  }

  onEvent(handler: SyncEventHandler): () => void {
    this.eventHandlers.add(handler);
    return () => this.eventHandlers.delete(handler);
  }

  onReconnected(handler: ReconnectHandler): () => void {
    this.reconnectHandlers.add(handler);
    return () => this.reconnectHandlers.delete(handler);
  }

  /** Call after a successful save so the echoed RequestUpdated is ignored. */
  trackSave(requestId: string): void {
    this.recentSaves.set(requestId, Date.now());
    setTimeout(() => this.recentSaves.delete(requestId), SAVE_COOLDOWN_MS);
  }

  private isRecentSave(requestId: string): boolean {
    const t = this.recentSaves.get(requestId);
    return t !== undefined && Date.now() - t < SAVE_COOLDOWN_MS;
  }
}

export const workspaceSyncService = new WorkspaceSyncService();
