namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentResolutionAuditDto(
    Guid EnvironmentId,
    int ResolvedVariableCount,
    IReadOnlyList<string> ResolvedVariableKeys,
    IReadOnlyList<string> SecretVariableKeys
);
