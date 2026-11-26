namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CollectionFolderListResponse(
    Guid Id,
    Guid CollectionId,
    Guid? ParentFolderId,
    string Name,
    DateTime CreatedAt,
    DateTime UpdatedAt
);
