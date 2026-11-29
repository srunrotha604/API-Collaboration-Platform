import type { ApiClient } from "../client";
import type { Collection, CollectionFolder } from "@apihub/types";

export interface CreateCollectionRequest {
  name: string;
  description?: string;
}

export interface UpdateCollectionRequest {
  name: string;
  description?: string | null;
}

export interface CreateFolderRequest {
  name: string;
  parentFolderId?: string | null;
}

export interface UpdateFolderRequest {
  name: string;
  description?: string | null;
}

export class CollectionService {
  constructor(private readonly api: ApiClient) {}

  list(workspaceId: string) {
    return this.api.get<Collection[]>(
      `/api/v1/workspaces/${workspaceId}/collections`,
    );
  }

  getById(workspaceId: string, collectionId: string) {
    return this.api.get<Collection>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}`,
    );
  }

  create(workspaceId: string, data: CreateCollectionRequest) {
    return this.api.post<Collection>(
      `/api/v1/workspaces/${workspaceId}/collections`,
      data,
    );
  }

  update(workspaceId: string, collectionId: string, data: UpdateCollectionRequest) {
    return this.api.put<Collection>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}`,
      data,
    );
  }

  delete(workspaceId: string, collectionId: string) {
    return this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}`,
    );
  }

  getFolders(workspaceId: string, collectionId: string) {
    return this.api.get<CollectionFolder[]>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/folders/tree`,
    );
  }

  createFolder(workspaceId: string, collectionId: string, data: CreateFolderRequest) {
    return this.api.post<CollectionFolder>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/folders`,
      data,
    );
  }

  updateFolder(workspaceId: string, collectionId: string, folderId: string, data: UpdateFolderRequest) {
    return this.api.put<CollectionFolder>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/folders/${folderId}`,
      data,
    );
  }

  deleteFolder(workspaceId: string, collectionId: string, folderId: string) {
    return this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/folders/${folderId}`,
    );
  }
}
