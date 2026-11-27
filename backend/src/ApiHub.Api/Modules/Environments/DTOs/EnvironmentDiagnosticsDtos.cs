namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentVariableDiagnostic(
    string Key,
    bool Exists,
    bool IsSecret,
    bool IsResolved
);

public sealed record EnvironmentDiagnosticsResponse(
    Guid? EnvironmentId,
    IReadOnlyList<EnvironmentVariableDiagnostic> Variables,
    bool IsValid
);
