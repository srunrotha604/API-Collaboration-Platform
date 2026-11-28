import type { ApiClient } from "../client";
import type { ApiRequestListItem, HttpMethod } from "@apihub/types";

export interface CreateRequestRequest {
  name: string;
  method: HttpMethod;
  url: string;
  folderId?: string | null;
  isDeprecated: false;
}

export class RequestService {
  constructor(private readonly api: ApiClient) {}

  listRoot(workspaceId: string, collectionId: string) {
    return this.api.get<ApiRequestListItem[]>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/root`,
    );
  }

  listByFolder(workspaceId: string, collectionId: string, folderId: string) {
    return this.api.get<ApiRequestListItem[]>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/folder/${folderId}`,
    );
  }

  create(workspaceId: string, collectionId: string, data: CreateRequestRequest) {
    return this.api.post<ApiRequestListItem>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests`,
      data,
    );
  }
}
