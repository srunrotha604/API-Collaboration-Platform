import type { ApiClient } from "../client";
import type {
  PagedResponse,
  RequestHistoryQuery,
  RequestHistoryResponse,
  RequestHistoryStatisticsQuery,
  RequestHistoryStatisticsResponse,
} from "./request-history.types";

export class RequestHistoryService {
  constructor(private readonly api: ApiClient) {}

  list(
    workspaceId: string,
    collectionId: string,
    requestId: string,
    query: RequestHistoryQuery = {}
  ) {
    const params = new URLSearchParams();

    if (query.page !== undefined) {
      params.set("page", String(query.page));
    }

    if (query.pageSize !== undefined) {
      params.set("pageSize", String(query.pageSize));
    }

    if (query.method) {
      params.set("method", query.method);
    }

    if (query.statusCode !== undefined) {
      params.set("statusCode", String(query.statusCode));
    }

    if (query.isSuccessful !== undefined) {
      params.set("isSuccessful", String(query.isSuccessful));
    }

    if (query.from) {
      params.set("from", query.from);
    }

    if (query.to) {
      params.set("to", query.to);
    }

    const queryString = params.toString();
    const suffix = queryString ? `?${queryString}` : "";

    return this.api.get<PagedResponse<RequestHistoryResponse>>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}/history${suffix}`
    );
  }

  getStatistics(
    workspaceId: string,
    collectionId: string,
    requestId: string,
    query: RequestHistoryStatisticsQuery = {}
  ) {
    const params = new URLSearchParams();

    if (query.from) {
      params.set("from", query.from);
    }

    if (query.to) {
      params.set("to", query.to);
    }

    const queryString = params.toString();
    const suffix = queryString ? `?${queryString}` : "";

    return this.api.get<RequestHistoryStatisticsResponse>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}/history/statistics${suffix}`
    );
  }

  async deleteOne(
    workspaceId: string,
    collectionId: string,
    requestId: string,
    historyId: string
  ): Promise<void> {
    await this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}/history/${historyId}`
    );
  }

  async clear(
    workspaceId: string,
    collectionId: string,
    requestId: string
  ): Promise<void> {
    await this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}/history/`
    );
  }
}
