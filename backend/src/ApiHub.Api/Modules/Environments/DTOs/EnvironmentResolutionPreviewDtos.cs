namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentResolutionPreviewRequest(
    string Input
);

public sealed record EnvironmentResolutionPreviewResponse(
    string? ResolvedValue,
    bool ContainsSecrets,
    IReadOnlyList<string> ReferencedVariables
);
