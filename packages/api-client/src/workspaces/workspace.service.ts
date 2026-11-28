import type { ApiClient } from "../client";
import type { Workspace } from "@apihub/types";
import type { WorkspaceListItem } from "./workspace.types";

export interface CreateWorkspaceRequest {
  name: string;
}

export class WorkspaceService {
  constructor(private readonly api: ApiClient) {}

  list() {
    return this.api.get<WorkspaceListItem[]>("/api/v1/workspaces");
  }

  getById(workspaceId: string) {
    return this.api.get<Workspace>(
      `/api/v1/workspaces/${workspaceId}`
    );
  }

  create(data: CreateWorkspaceRequest) {
    return this.api.post<Workspace>("/api/v1/workspaces", data);
  }
}
