namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record RenameEnvironmentVariableRequest(
    string NewKey
);

public sealed record EnvironmentVariableReference(
    Guid RequestId,
    string RequestName,
    string Component,
    string OriginalKey
);

public sealed record RenameEnvironmentVariableResponse(
    Guid VariableId,
    string OldKey,
    string NewKey,
    int AffectedRequestCount,
    IReadOnlyList<EnvironmentVariableReference> References
);
