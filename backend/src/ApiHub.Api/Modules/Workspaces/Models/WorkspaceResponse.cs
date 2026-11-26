namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record WorkspaceResponse(
    Guid Id,
    string Name,
    string Slug,
    string OwnerId,
    DateTime CreatedAt,
    DateTime UpdatedAt
);
