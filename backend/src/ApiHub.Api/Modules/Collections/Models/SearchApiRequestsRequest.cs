namespace ApiHub.Api.Modules.Collections.Models;

public sealed record SearchApiRequestsRequest(
    string? Search,
    string? Method,
    int Page = 1,
    int PageSize = 20
);
