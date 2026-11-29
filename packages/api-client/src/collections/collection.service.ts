import type { ApiClient } from "../client";
import type { Collection, CollectionFolder } from "@apihub/types";

export interface CreateCollectionRequest {
  name: string;
  description?: string;
}

export interface CreateFolderRequest {
  name: string;
  parentFolderId?: string | null;
}

export class CollectionService {
  constructor(private readonly api: ApiClient) {}

  list(workspaceId: string) {
    return this.api.get<Collection[]>(
      `/api/v1/workspaces/${workspaceId}/collections`,
    );
  }

  create(workspaceId: string, data: CreateCollectionRequest) {
    return this.api.post<Collection>(
      `/api/v1/workspaces/${workspaceId}/collections`,
      data,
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

  delete(workspaceId: string, collectionId: string) {
    return this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}`,
    );
  }

  deleteFolder(workspaceId: string, collectionId: string, folderId: string) {
    return this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/folders/${folderId}`,
    );
  }
}
