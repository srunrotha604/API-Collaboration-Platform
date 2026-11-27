namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentVariableDependency(
    string Key,
    IReadOnlyList<string> DependsOn,
    IReadOnlyList<string> UsedBy
);

public sealed record EnvironmentDependencyResponse(
    Guid EnvironmentId,
    int TotalVariables,
    int VariablesWithDependencies,
    IReadOnlyList<string> CircularDependencies,
    IReadOnlyList<EnvironmentVariableDependency> Variables
);
