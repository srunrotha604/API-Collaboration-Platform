namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record WorkspaceMemberResponse(
    string UserId,
    string Email,
    string DisplayName,
    string Role,
    DateTime JoinedAt
);
