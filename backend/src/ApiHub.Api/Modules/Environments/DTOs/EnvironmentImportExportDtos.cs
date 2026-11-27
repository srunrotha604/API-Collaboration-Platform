namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentExportRequest(
    bool IncludeSecretValues = false
);

public sealed record EnvironmentExportVariable(
    string Key,
    string? Value,
    bool IsSecret
);

public sealed record EnvironmentExportResponse(
    string Name,
    string? Description,
    DateTime ExportedAt,
    IReadOnlyList<EnvironmentExportVariable> Variables
);

public sealed record EnvironmentImportRequest(
    string Name,
    string? Description,
    IReadOnlyList<EnvironmentExportVariable> Variables,
    bool OverwriteExisting = false
);

public sealed record EnvironmentImportResponse(
    Guid EnvironmentId,
    int ImportedCount,
    int UpdatedCount,
    int SkippedCount
);

public sealed record DuplicateEnvironmentRequest(
    string Name,
    string? Description
);
