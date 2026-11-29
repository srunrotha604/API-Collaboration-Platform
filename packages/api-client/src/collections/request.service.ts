import type { ApiClient } from "../client";
import type { ApiRequest, ApiRequestListItem, HttpMethod } from "@apihub/types";
import type { UpdateApiRequestRequest } from "./request-update.types";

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

  getById(workspaceId: string, collectionId: string, requestId: string) {
    return this.api.get<ApiRequest>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}`,
    );
  }

  update(
    workspaceId: string,
    collectionId: string,
    requestId: string,
    body: UpdateApiRequestRequest,
  ) {
    return this.api.put<ApiRequest>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}`,
      body,
    );
  }

  delete(workspaceId: string, collectionId: string, requestId: string) {
    return this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}`,
    );
  }
}
