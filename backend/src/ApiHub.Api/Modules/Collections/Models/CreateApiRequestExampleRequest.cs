namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CreateApiRequestExampleRequest(
    string Name,
    int StatusCode,
    Dictionary<string, string>? Headers,
    string? Body,
    string? Description
);
