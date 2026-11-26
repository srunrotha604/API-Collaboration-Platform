namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record WorkspaceListResponse(
    Guid Id,
    string Name,
    string Slug,
    string OwnerId,
    DateTime CreatedAt
);
