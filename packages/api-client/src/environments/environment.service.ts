import type { ApiClient } from "../client";
import type {
  ActiveEnvironmentResponse,
  BulkDeleteEnvironmentVariablesRequest,
  BulkDeleteEnvironmentVariablesResponse,
  BulkUpdateEnvironmentVariablesRequest,
  BulkUpdateEnvironmentVariablesResponse,
  CreateEnvironmentRequest,
  CreateEnvironmentVariableRequest,
  DuplicateEnvironmentRequest,
  EnvironmentExportResponse,
  EnvironmentImportRequest,
  EnvironmentImportResponse,
  EnvironmentListResponse,
  EnvironmentResponse,
  EnvironmentVariableResponse,
  SetActiveEnvironmentRequest,
  UpdateEnvironmentRequest,
  UpdateEnvironmentVariableRequest,
} from "./environment.types";

export class EnvironmentService {
  constructor(private readonly api: ApiClient) {}

  private base(workspaceId: string): string {
    return `/api/v1/workspaces/${workspaceId}/environments`;
  }

  list(workspaceId: string): Promise<EnvironmentListResponse> {
    return this.api.get<EnvironmentListResponse>(this.base(workspaceId));
  }

  get(workspaceId: string, environmentId: string): Promise<EnvironmentResponse> {
    return this.api.get<EnvironmentResponse>(`${this.base(workspaceId)}/${environmentId}`);
  }

  create(workspaceId: string, request: CreateEnvironmentRequest): Promise<EnvironmentResponse> {
    return this.api.post<EnvironmentResponse>(this.base(workspaceId), request);
  }

  update(
    workspaceId: string,
    environmentId: string,
    request: UpdateEnvironmentRequest
  ): Promise<EnvironmentResponse> {
    return this.api.put<EnvironmentResponse>(
      `${this.base(workspaceId)}/${environmentId}`,
      request
    );
  }

  duplicate(
    workspaceId: string,
    environmentId: string,
    request: DuplicateEnvironmentRequest
  ): Promise<EnvironmentResponse> {
    return this.api.post<EnvironmentResponse>(
      `${this.base(workspaceId)}/${environmentId}/duplicate`,
      request
    );
  }

  async delete(workspaceId: string, environmentId: string): Promise<void> {
    await this.api.delete(`${this.base(workspaceId)}/${environmentId}`);
  }

  getActive(workspaceId: string): Promise<ActiveEnvironmentResponse> {
    return this.api.get<ActiveEnvironmentResponse>(
      `/api/v1/workspaces/${workspaceId}/active-environment`
    );
  }

  setActive(workspaceId: string, request: SetActiveEnvironmentRequest): Promise<ActiveEnvironmentResponse> {
    return this.api.put<ActiveEnvironmentResponse>(
      `/api/v1/workspaces/${workspaceId}/active-environment`,
      request
    );
  }

  async clearActive(workspaceId: string): Promise<void> {
    await this.api.delete(`/api/v1/workspaces/${workspaceId}/active-environment`);
  }

  exportEnv(workspaceId: string, environmentId: string, includeSecretValues = false) {
    return this.api.post<EnvironmentExportResponse>(
      `/api/v1/workspaces/${workspaceId}/environments/${environmentId}/export`,
      { includeSecretValues }
    );
  }

  importEnv(workspaceId: string, request: EnvironmentImportRequest) {
    return this.api.post<EnvironmentImportResponse>(
      `/api/v1/workspaces/${workspaceId}/environments/import`,
      request
    );
  }
}

export class EnvironmentVariableService {
  constructor(private readonly api: ApiClient) {}

  private base(workspaceId: string, environmentId: string): string {
    return `/api/v1/workspaces/${workspaceId}/environments/${environmentId}/variables`;
  }

  list(workspaceId: string, environmentId: string): Promise<EnvironmentVariableResponse[]> {
    return this.api.get<EnvironmentVariableResponse[]>(this.base(workspaceId, environmentId));
  }

  create(
    workspaceId: string,
    environmentId: string,
    request: CreateEnvironmentVariableRequest
  ): Promise<EnvironmentVariableResponse> {
    return this.api.post<EnvironmentVariableResponse>(
      this.base(workspaceId, environmentId),
      request
    );
  }

  update(
    workspaceId: string,
    environmentId: string,
    variableId: string,
    request: UpdateEnvironmentVariableRequest
  ): Promise<EnvironmentVariableResponse> {
    return this.api.put<EnvironmentVariableResponse>(
      `${this.base(workspaceId, environmentId)}/${variableId}`,
      request
    );
  }

  async delete(workspaceId: string, environmentId: string, variableId: string): Promise<void> {
    await this.api.delete(`${this.base(workspaceId, environmentId)}/${variableId}`);
  }

  bulkUpdate(
    workspaceId: string,
    environmentId: string,
    request: BulkUpdateEnvironmentVariablesRequest
  ): Promise<BulkUpdateEnvironmentVariablesResponse> {
    return this.api.put<BulkUpdateEnvironmentVariablesResponse>(
      `${this.base(workspaceId, environmentId)}/bulk`,
      request
    );
  }

  bulkDelete(
    workspaceId: string,
    environmentId: string,
    request: BulkDeleteEnvironmentVariablesRequest
  ): Promise<BulkDeleteEnvironmentVariablesResponse> {
    return this.api.request<BulkDeleteEnvironmentVariablesResponse>(
      `${this.base(workspaceId, environmentId)}/bulk`,
      { method: "DELETE", body: JSON.stringify(request) }
    );
  }
}
