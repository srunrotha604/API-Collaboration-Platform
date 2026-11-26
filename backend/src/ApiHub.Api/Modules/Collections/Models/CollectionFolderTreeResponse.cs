namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CollectionFolderTreeResponse(
    Guid Id,
    Guid CollectionId,
    Guid? ParentFolderId,
    string Name,
    string? Description,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    List<CollectionFolderTreeResponse> Children
);
