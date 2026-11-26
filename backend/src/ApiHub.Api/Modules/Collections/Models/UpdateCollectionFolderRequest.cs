namespace ApiHub.Api.Modules.Collections.Models;

public sealed record UpdateCollectionFolderRequest(
    string Name,
    string? Description
);
