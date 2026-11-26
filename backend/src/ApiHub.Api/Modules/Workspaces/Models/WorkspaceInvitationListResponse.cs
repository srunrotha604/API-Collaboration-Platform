namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record WorkspaceInvitationListResponse(
    Guid Id,
    Guid WorkspaceId,
    string Email,
    string Role,
    string Status,
    string InvitedByUserId,
    DateTime CreatedAt,
    DateTime ExpiresAt,
    DateTime? AcceptedAt,
    DateTime? RevokedAt
);
