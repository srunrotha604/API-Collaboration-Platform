namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record UnresolvedVariableReference(
    string Key,
    IReadOnlyList<Guid> RequestIds
);

public sealed record UnresolvedVariableResponse(
    Guid EnvironmentId,
    int TotalUnresolvedVariables,
    int AffectedRequests,
    IReadOnlyList<UnresolvedVariableReference> Variables
);
