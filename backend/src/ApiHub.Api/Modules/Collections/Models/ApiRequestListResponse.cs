namespace ApiHub.Api.Modules.Collections.Models;

public sealed record ApiRequestListResponse(
    Guid Id,
    Guid CollectionId,
    Guid? FolderId,
    string Name,
    string Method,
    string Url,
    DateTime UpdatedAt
);
