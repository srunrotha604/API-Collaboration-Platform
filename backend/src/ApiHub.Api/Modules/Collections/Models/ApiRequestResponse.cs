namespace ApiHub.Api.Modules.Collections.Models;

public sealed record ApiRequestResponse(
    Guid Id,
    Guid CollectionId,
    Guid? FolderId,
    string Name,
    string? Description,
    string Method,
    string Url,
    Dictionary<string, string> Headers,
    Dictionary<string, string> QueryParams,
    string? Body,
    string? BodyType,
    string CreatedByUserId,
    DateTime CreatedAt,
    DateTime UpdatedAt
);
