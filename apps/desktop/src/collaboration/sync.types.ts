// Mirrors ApiHub.Api.Modules.Realtime.DTOs — C# PascalCase records → camelCase JSON

export interface CollectionCreatedEvent {
  workspaceId: string;
  collectionId: string;
  name: string;
  description: string | null;
  createdByUserId: string;
  createdAt: string;
}

export interface CollectionUpdatedEvent {
  workspaceId: string;
  collectionId: string;
  name: string;
  description: string | null;
  updatedAt: string;
}

export interface CollectionDeletedEvent {
  workspaceId: string;
  collectionId: string;
}

export interface FolderCreatedEvent {
  workspaceId: string;
  collectionId: string;
  folderId: string;
  parentFolderId: string | null;
  name: string;
  description: string | null;
  createdByUserId: string;
  createdAt: string;
}

export interface FolderUpdatedEvent {
  workspaceId: string;
  collectionId: string;
  folderId: string;
  name: string;
  description: string | null;
  updatedAt: string;
}

export interface FolderMovedEvent {
  workspaceId: string;
  collectionId: string;
  folderId: string;
  oldParentFolderId: string | null;
  newParentFolderId: string | null;
  updatedAt: string;
}

export interface FolderDeletedEvent {
  workspaceId: string;
  collectionId: string;
  folderId: string;
  deletedFolderIds: string[];
}

export interface RequestCreatedEvent {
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

export interface RequestUpdatedEvent {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  folderId: string | null;
  name: string;
  method: string;
  url: string;
  updatedAt: string;
}

export interface RequestDeletedEvent {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  folderId: string | null;
}

export interface RequestMovedEvent {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  oldFolderId: string | null;
  newFolderId: string | null;
  updatedAt: string;
}

export interface RequestReorderedEvent {
  workspaceId: string;
  collectionId: string;
  folderId: string | null;
  orderedRequestIds: string[];
}

export type SyncEvent =
  | { type: "CollectionCreated";  payload: CollectionCreatedEvent  }
  | { type: "CollectionUpdated";  payload: CollectionUpdatedEvent  }
  | { type: "CollectionDeleted";  payload: CollectionDeletedEvent  }
  | { type: "FolderCreated";      payload: FolderCreatedEvent      }
  | { type: "FolderUpdated";      payload: FolderUpdatedEvent      }
  | { type: "FolderMoved";        payload: FolderMovedEvent        }
  | { type: "FolderDeleted";      payload: FolderDeletedEvent      }
  | { type: "RequestCreated";     payload: RequestCreatedEvent     }
  | { type: "RequestUpdated";     payload: RequestUpdatedEvent     }
  | { type: "RequestDeleted";     payload: RequestDeletedEvent     }
  | { type: "RequestMoved";       payload: RequestMovedEvent       }
  | { type: "RequestReordered";   payload: RequestReorderedEvent   };

export type SyncStatus = "synced" | "syncing" | "reconnecting" | "disconnected";
