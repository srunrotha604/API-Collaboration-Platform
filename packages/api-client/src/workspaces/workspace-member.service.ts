import type { ApiClient } from "../client";
import type { WorkspaceMemberListItem } from "./workspace.types";

export class WorkspaceMemberService {
  constructor(private readonly api: ApiClient) {}

  list(workspaceId: string) {
    return this.api.get<WorkspaceMemberListItem[]>(
      `/api/v1/workspaces/${workspaceId}/members`
    );
  }
}
