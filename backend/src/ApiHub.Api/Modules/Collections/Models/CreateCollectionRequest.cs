namespace ApiHub.Api.Modules.Collections.Models;

public sealed record CreateCollectionRequest(
    string Name,
    string? Description
);
