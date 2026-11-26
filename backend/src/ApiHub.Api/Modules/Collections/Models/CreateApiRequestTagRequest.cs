namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CreateApiRequestTagRequest(
    string Name,
    string? Color
);
