namespace ApiHub.Api.Modules.Collections.Models;

public sealed record UpdateApiRequestExampleRequest(
    string Name,
    int StatusCode,
    Dictionary<string, string>? Headers,
    string? Body,
    string? Description
);
