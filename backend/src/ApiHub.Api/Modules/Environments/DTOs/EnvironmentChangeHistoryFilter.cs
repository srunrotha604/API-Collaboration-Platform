namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record EnvironmentChangeHistoryFilter(
    IReadOnlyCollection<string>? Actions = null,
    string? VariableKey = null,
    string? UserId = null,
    string? ActorName = null,
    DateTime? From = null,
    DateTime? To = null
);
