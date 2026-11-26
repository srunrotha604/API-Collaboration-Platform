namespace ApiHub.Api.Modules.Collections.Models;

public sealed record ApiRequestExampleResponse(
    Guid Id,
    Guid ApiRequestId,
    string Name,
    int StatusCode,
    Dictionary<string, string> Headers,
    string? Body,
    string? Description,
    string CreatedByUserId,
    DateTime CreatedAt,
    DateTime UpdatedAt
);
