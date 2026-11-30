// TypeScript DTOs mirroring backend Modules/Realtime/DTOs/*.cs
// All GUIDs arrive as lowercase hyphenated strings; DateTime as ISO-8601.

export interface CollectionCreatedPayload {
  workspaceId: string;
  collectionId: string;
  name: string;
  description: string | null;
  createdByUserId: string;
  createdAt: string;
}

export interface CollectionUpdatedPayload {
  workspaceId: string;
  collectionId: string;
  name: string;
  description: string | null;
  updatedAt: string;
}

export interface CollectionDeletedPayload {
  workspaceId: string;
  collectionId: string;
}

export interface FolderCreatedPayload {
  workspaceId: string;
  collectionId: string;
  folderId: string;
  parentFolderId: string | null;
  name: string;
  description: string | null;
  createdByUserId: string;
  createdAt: string;
}

export interface FolderUpdatedPayload {
  workspaceId: string;
  collectionId: string;
  folderId: string;
  name: string;
  description: string | null;
  updatedAt: string;
}

export interface FolderMovedPayload {
  workspaceId: string;
  collectionId: string;
  folderId: string;
  oldParentFolderId: string | null;
  newParentFolderId: string | null;
  updatedAt: string;
}

export interface FolderDeletedPayload {
  workspaceId: string;
  collectionId: string;
  folderId: string;
  deletedFolderIds: string[];
}

export interface RequestCreatedPayload {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  folderId: string | null;
  name: string;
  method: string;
  url: string;
  createdByUserId: string;
  createdAt: string;
}

export interface RequestUpdatedPayload {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  folderId: string | null;
  name: string;
  method: string;
  url: string;
  updatedAt: string;
}

export interface RequestDeletedPayload {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  folderId: string | null;
}

export interface RequestMovedPayload {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  oldFolderId: string | null;
  newFolderId: string | null;
  updatedAt: string;
}

export interface RequestReorderedPayload {
  workspaceId: string;
  collectionId: string;
  folderId: string | null;
  orderedRequestIds: string[];
}

export interface PresenceUserPayload {
  userId: string;
  displayName: string;
  email: string;
  connectedAt: string;
}

export interface PresenceChangedPayload {
  workspaceId: string;
  user: PresenceUserPayload;
  status: "Online" | "Offline";
}

export interface WorkspaceNotificationPayload {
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
