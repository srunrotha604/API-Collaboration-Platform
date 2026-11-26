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
