namespace ApiHub.Api.Modules.Collections.Models;

public sealed record UpdateCollectionRequest(
    string Name,
    string? Description
);
