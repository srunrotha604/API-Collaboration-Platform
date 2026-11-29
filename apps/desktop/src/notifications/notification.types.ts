export type NotificationConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

export interface WorkspaceNotification {
  id: string;
  workspaceId: string;
  actorUserId: string;
  type: string;
  message: string;
  resourceType: string | null;
  resourceId: string | null;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
}
