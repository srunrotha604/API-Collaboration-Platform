namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentVariableRenamePreviewResponse(
    Guid EnvironmentId,
    Guid VariableId,
    string CurrentKey,
    string NewKey,
    int AffectedRequestCount,
    IReadOnlyList<Guid> AffectedRequestIds,
    bool CanRename
);
