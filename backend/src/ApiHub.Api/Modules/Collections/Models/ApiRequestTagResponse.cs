namespace ApiHub.Api.Modules.Collections.Models;

public sealed record ApiRequestTagResponse(
    Guid Id,
    Guid CollectionId,
    string Name,
    string Color,
    DateTime CreatedAt
);
