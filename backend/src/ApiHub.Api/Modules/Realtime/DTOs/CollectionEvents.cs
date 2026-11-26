namespace ApiHub.Api.Modules.Realtime.DTOs;

public sealed record CollectionCreatedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    string Name,
    string? Description,
    string CreatedByUserId,
    DateTime CreatedAt
);

public sealed record CollectionUpdatedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    string Name,
    string? Description,
    DateTime UpdatedAt
);

public sealed record CollectionDeletedEvent(
    Guid WorkspaceId,
    Guid CollectionId
);
