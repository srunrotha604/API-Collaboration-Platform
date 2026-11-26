namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record InvitationResponse(
    Guid Id,
    Guid WorkspaceId,
    string Email,
    string Role,
    string Status,
    DateTime CreatedAt,
    DateTime ExpiresAt,
    string? InvitationToken = null
);
