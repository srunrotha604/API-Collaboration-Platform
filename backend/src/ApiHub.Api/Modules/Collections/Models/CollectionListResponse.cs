namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CollectionListResponse(
    Guid Id,
    Guid WorkspaceId,
    string Name,
    string? Description,
    string CreatedByUserId,
    DateTime CreatedAt,
    DateTime UpdatedAt
);
