namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CollectionFolderResponse(
    Guid Id,
    Guid CollectionId,
    Guid? ParentFolderId,
    string Name,
    string? Description,
    string CreatedByUserId,
    DateTime CreatedAt,
    DateTime UpdatedAt
);
