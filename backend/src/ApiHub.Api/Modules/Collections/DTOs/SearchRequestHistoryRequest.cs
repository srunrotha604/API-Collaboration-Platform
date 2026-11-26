namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record SearchRequestHistoryRequest(
    string? Search,
    string? Method,
    int? StatusCode,
    bool? IsSuccessful,
    DateTime? From,
    DateTime? To,
    int Page = 1,
    int PageSize = 20
);
