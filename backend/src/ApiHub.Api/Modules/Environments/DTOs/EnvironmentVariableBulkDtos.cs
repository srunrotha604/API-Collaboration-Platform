namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record BulkUpdateEnvironmentVariableItem(
    string Key,
    string Value,
    bool IsSecret
);

public sealed record BulkUpdateEnvironmentVariablesRequest(
    IReadOnlyList<BulkUpdateEnvironmentVariableItem> Variables
);

public sealed record BulkUpdateEnvironmentVariablesResponse(
    int CreatedCount,
    int UpdatedCount,
    int TotalCount
);

public sealed record BulkDeleteEnvironmentVariablesRequest(
    IReadOnlyList<Guid> VariableIds
);

public sealed record BulkDeleteEnvironmentVariablesResponse(
    int DeletedCount
);
