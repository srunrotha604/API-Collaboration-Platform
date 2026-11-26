namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CollectionResponse(
    Guid Id,
    Guid WorkspaceId,
    string Name,
    string? Description,
    string CreatedByUserId,
    DateTime CreatedAt,
    DateTime UpdatedAt
);
