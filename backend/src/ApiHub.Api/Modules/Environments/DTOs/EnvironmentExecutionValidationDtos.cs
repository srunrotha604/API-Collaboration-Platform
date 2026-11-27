namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentExecutionValidationResponse(
    bool IsValid,
    IReadOnlyList<string> Errors,
    IReadOnlyList<string> ReferencedVariables
);
