namespace ApiHub.Api.Modules.Realtime.DTOs;

public sealed record FolderCreatedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid FolderId,
    Guid? ParentFolderId,
    string Name,
    string? Description,
    string CreatedByUserId,
    DateTime CreatedAt
);

public sealed record FolderUpdatedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid FolderId,
    string Name,
    string? Description,
    DateTime UpdatedAt
);

public sealed record FolderMovedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid FolderId,
    Guid? OldParentFolderId,
    Guid? NewParentFolderId,
    DateTime UpdatedAt
);

public sealed record FolderDeletedEvent(
    Guid WorkspaceId,
    Guid CollectionId,
    Guid FolderId,
    List<Guid> DeletedFolderIds
);
