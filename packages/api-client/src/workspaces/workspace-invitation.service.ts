import type { ApiClient } from "../client";

export interface CreateWorkspaceInvitationRequest {
  email: string;
  role: "Admin" | "Member";
}

export interface AcceptWorkspaceInvitationRequest {
  token: string;
}

export interface WorkspaceInvitation {
  id: string;
  workspaceId: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  expiresAt: string;
  invitedByUserId?: string;
  acceptedAt?: string | null;
  revokedAt?: string | null;
  invitationToken?: string | null;
}

export class WorkspaceInvitationService {
  constructor(private readonly api: ApiClient) {}

  list(workspaceId: string) {
    return this.api.get<WorkspaceInvitation[]>(
      `/api/v1/workspaces/${workspaceId}/invitations`
    );
  }

  create(
    workspaceId: string,
    data: CreateWorkspaceInvitationRequest
  ) {
    return this.api.post<WorkspaceInvitation>(
      `/api/v1/workspaces/${workspaceId}/invitations`,
      data
    );
  }

  revoke(workspaceId: string, invitationId: string) {
    return this.api.delete<void>(
      `/api/v1/workspaces/${workspaceId}/invitations/${invitationId}`
    );
  }

  accept(data: AcceptWorkspaceInvitationRequest) {
    return this.api.post<{ workspaceId: string }>(
      "/api/v1/workspace-invitations/accept",
      data
    );
  }
}
