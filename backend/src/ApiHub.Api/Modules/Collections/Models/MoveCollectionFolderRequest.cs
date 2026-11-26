namespace ApiHub.Api.Modules.Collections.Models;

public sealed record MoveCollectionFolderRequest(
    Guid? ParentFolderId
);
