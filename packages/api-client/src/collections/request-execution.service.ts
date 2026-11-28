import type { ApiClient } from "../client";
import type { RequestExecutionResponse } from "./request-execution.types";

export class RequestExecutionService {
  constructor(private readonly api: ApiClient) {}

  execute(workspaceId: string, collectionId: string, requestId: string): Promise<RequestExecutionResponse> {
    return this.api.post<RequestExecutionResponse>(
      `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/requests/${requestId}/execute`,
    );
  }
}
