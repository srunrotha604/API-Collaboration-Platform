namespace ApiHub.Api.Modules.Realtime.DTOs;

public sealed record ApiRequestCreatedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid RequestId,
    Guid? FolderId,
    string Name,
    string Method,
    string Url,
    string CreatedByUserId,
    DateTime CreatedAt
);

public sealed record ApiRequestUpdatedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid RequestId,
    Guid? FolderId,
    string Name,
    string Method,
    string Url,
    DateTime UpdatedAt
);

public sealed record ApiRequestDeletedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid RequestId,
    Guid? FolderId
);

public sealed record ApiRequestMovedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid RequestId,
    Guid? OldFolderId,
    Guid? NewFolderId,
    DateTime UpdatedAt
);

public sealed record ApiRequestReorderedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid? FolderId,
    List<Guid> OrderedRequestIds
);
