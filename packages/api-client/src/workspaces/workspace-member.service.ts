import type { ApiClient } from "../client";
import type { WorkspaceMemberListItem } from "./workspace.types";

export class WorkspaceMemberService {
  constructor(private readonly api: ApiClient) {}

  list(workspaceId: string) {
    return this.api.get<WorkspaceMemberListItem[]>(
      `/api/v1/workspaces/${workspaceId}/members`
    );
  }

  remove(workspaceId: string, userId: string) {
    return this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/members/${userId}`
    );
  }

  updateRole(
    workspaceId: string,
    userId: string,
    role: "Admin" | "Member"
  ) {
    return this.api.patch<void>(
      `/api/v1/workspaces/${workspaceId}/members/${userId}/role`,
      { role }
    );
  }
}
