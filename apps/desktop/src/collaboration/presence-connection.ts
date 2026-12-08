import { notificationConnection } from "../notifications/notification-connection";
import { NotificationEvents } from "../notifications/notification-events";
import type {
  PresenceChangedEvent,
  WorkspaceActivityEvent,
  WorkspaceStateSnapshot,
} from "./presence.types";

type PresenceHandler = (event: PresenceChangedEvent) => void;
type ActivityHandler = (event: WorkspaceActivityEvent) => void;

export const presenceConnection = {
  async joinWorkspace(workspaceId: string): Promise<WorkspaceStateSnapshot> {
    await notificationConnection.invoke("JoinWorkspace", workspaceId);
    return notificationConnection.invoke<WorkspaceStateSnapshot>(
      "GetWorkspaceState",
      workspaceId,
    );
  },
  async leaveWorkspace(workspaceId: string): Promise<void> {
    await notificationConnection.invoke("LeaveWorkspace", workspaceId);
  },

  async startTyping(workspaceId: string, requestId: string): Promise<void> {
    await notificationConnection.invoke("StartTyping", workspaceId, requestId);
  },

  async stopTyping(workspaceId: string, requestId: string): Promise<void> {
    await notificationConnection.invoke("StopTyping", workspaceId, requestId);
  },

  async startEditing(workspaceId: string, requestId: string): Promise<void> {
    await notificationConnection.invoke("StartEditing", workspaceId, requestId);
  },

  async stopEditing(workspaceId: string, requestId: string): Promise<void> {
    await notificationConnection.invoke("StopEditing", workspaceId, requestId);
  },

  onUserJoined(handler: PresenceHandler): () => void {
    return notificationConnection.on(
      NotificationEvents.UserJoined,
      handler as (...args: unknown[]) => void,
    );
  },

  onUserLeft(handler: PresenceHandler): () => void {
    return notificationConnection.on(
      NotificationEvents.UserLeft,
      handler as (...args: unknown[]) => void,
    );
  },

  onActivityStarted(handler: ActivityHandler): () => void {
    const unTyping = notificationConnection.on(
      NotificationEvents.UserStartedTyping,
      handler as (...args: unknown[]) => void,
    );
    const unEditing = notificationConnection.on(
      NotificationEvents.UserStartedEditing,
      handler as (...args: unknown[]) => void,
    );
    return () => {
      unTyping();
      unEditing();
    };
  },

  onActivityStopped(handler: ActivityHandler): () => void {
    const unTyping = notificationConnection.on(
      NotificationEvents.UserStoppedTyping,
      handler as (...args: unknown[]) => void,
    );
    const unEditing = notificationConnection.on(
      NotificationEvents.UserStoppedEditing,
      handler as (...args: unknown[]) => void,
    );
    return () => {
      unTyping();
      unEditing();
    };
  },
};
