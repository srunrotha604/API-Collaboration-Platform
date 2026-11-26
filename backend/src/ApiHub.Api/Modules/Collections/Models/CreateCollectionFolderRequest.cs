namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CreateCollectionFolderRequest(
    string Name,
    string? Description,
    Guid? ParentFolderId
);
