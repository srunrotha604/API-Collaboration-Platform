namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record WorkspaceActivityEvent(
    Guid WorkspaceId,
    Guid ApiRequestId,
    string UserId,
    string DisplayName,
    string Activity
);

public sealed record WorkspaceActivityRemoval(
    Guid WorkspaceId,
    Guid ApiRequestId,
    string UserId,
    string DisplayName,
    string Activity
);
