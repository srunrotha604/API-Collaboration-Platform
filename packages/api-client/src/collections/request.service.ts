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

export interface RequestSearchQuery {
  search?: string;
  method?: string;
  page?: number;
  pageSize?: number;
}

export interface RequestSearchResult {
  items: ApiRequestListItem[];
  totalCount: number;
  page: number;
  pageSize: number;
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

  search(workspaceId: string, collectionId: string, query: RequestSearchQuery = {}) {
    const params = new URLSearchParams();
    if (query.search) params.set("search", query.search);
    if (query.method) params.set("method", query.method);
    if (query.page !== undefined) params.set("page", String(query.page));
    if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
    const qs = params.toString();
    return this.api.get<RequestSearchResult>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/search${qs ? `?${qs}` : ""}`,
    );
  }
}
