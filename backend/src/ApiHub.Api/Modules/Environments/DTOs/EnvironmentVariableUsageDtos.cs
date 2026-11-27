namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentVariableUsageItem(
    string Key,
    bool IsSecret,
    int UsageCount,
    IReadOnlyList<Guid> RequestIds,
    bool IsUsed
);

public sealed record EnvironmentVariableUsageResponse(
    Guid EnvironmentId,
    int TotalVariables,
    int UsedVariables,
    int UnusedVariables,
    IReadOnlyList<EnvironmentVariableUsageItem> Variables
);
