namespace ApiHub.Api.Modules.Collections.Models;

public sealed record UpdateApiRequestRequest(
    string Name,
    string? Description,
    string Method,
    string Url,
    Dictionary<string, string>? Headers,
    Dictionary<string, string>? QueryParams,
    string? Body,
    string? BodyType,
    Guid? FolderId
);
