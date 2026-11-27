namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentChangeHistoryItem(
    Guid Id,
    string UserId,
    string DisplayName,
    string? Email,
    string Action,
    string DisplayAction,
    string Category,
    string? VariableKey,
    DateTime CreatedAt
);

public sealed record EnvironmentChangeHistoryResponse(
    Guid EnvironmentId,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages,
    IReadOnlyList<EnvironmentChangeHistoryItem> Items
);
