namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentChangeHistoryExportRequest(
    string? Action,
    string? VariableKey,
    DateTime? From,
    DateTime? To
);
