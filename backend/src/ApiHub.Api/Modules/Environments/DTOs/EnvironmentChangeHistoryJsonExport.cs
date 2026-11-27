namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentChangeHistoryJsonExport(
    Guid EnvironmentId,
    DateTime ExportedAt,
    int TotalRecords,
    IReadOnlyList<EnvironmentChangeHistoryItem> Items
);
