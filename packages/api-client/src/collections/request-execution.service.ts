import type { ApiClient } from "../client";
import type { RequestExecutionResponse } from "./request-execution.types";

export class RequestExecutionService {
  constructor(private readonly api: ApiClient) {}

  execute(
    workspaceId: string,
    collectionId: string,
    requestId: string,
    signal?: AbortSignal,
  ): Promise<RequestExecutionResponse> {
    return this.api.request<RequestExecutionResponse>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}/execute`,
      { method: "POST", signal },
    );
  }
}
