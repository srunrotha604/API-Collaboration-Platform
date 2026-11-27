namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record CreateEnvironmentVariableRequest(
    string Key,
    string Value,
    bool IsSecret
);

public sealed record UpdateEnvironmentVariableRequest(
    string Key,
    string Value,
    bool IsSecret
);

public sealed record EnvironmentVariableResponse(
    Guid Id,
    Guid EnvironmentId,
    string Key,
    string? Value,
    bool IsSecret,
    bool HasValue,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public sealed record EnvironmentVariableQuery(
    string? Search = null,
    bool? IsSecret = null,
    int Page = 1,
    int PageSize = 50
);

public sealed record EnvironmentVariablePagedResponse(
    IReadOnlyList<EnvironmentVariableResponse> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages
);
