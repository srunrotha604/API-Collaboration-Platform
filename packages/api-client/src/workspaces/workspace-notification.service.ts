import type { ApiClient } from "../client";

export interface WorkspaceNotificationItem {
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

export interface NotificationListResponse {
  items: WorkspaceNotificationItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export class WorkspaceNotificationService {
  constructor(private readonly client: ApiClient) {}

  list(
    workspaceId: string,
    page = 1,
    pageSize = 20
  ): Promise<NotificationListResponse> {
    return this.client.get(
      `/api/v1/workspaces/${workspaceId}/notifications?page=${page}&pageSize=${pageSize}`
    );
  }

  markAsRead(workspaceId: string, notificationId: string): Promise<void> {
    return this.client.patch(
      `/api/v1/workspaces/${workspaceId}/notifications/${notificationId}/read`,
      {}
    );
  }

  markAllAsRead(workspaceId: string): Promise<{ updatedCount: number }> {
    return this.client.patch(
      `/api/v1/workspaces/${workspaceId}/notifications/read-all`,
      {}
    );
  }
}
