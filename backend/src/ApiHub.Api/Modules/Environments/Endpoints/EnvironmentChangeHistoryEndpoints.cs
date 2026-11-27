using ApiHub.Api.Modules.Environments.Constants;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class EnvironmentChangeHistoryEndpoints
{
    private static readonly HashSet<string> ValidActions =
        new(EnvironmentChangeActions.All, StringComparer.Ordinal);

    public static IEndpointRouteBuilder MapEnvironmentChangeHistoryEndpoints(
        this IEndpointRouteBuilder app)
    {
        app.MapGet(
            "/history/actions",
            () => Results.Ok(EnvironmentChangeActionMetadataProvider.GetAll()))
            .RequireAuthorization();

        app.MapGet(
            "/{environmentId:guid}/history",
            async (
                Guid workspaceId,
                Guid environmentId,
                int? page,
                int? pageSize,
                string[]? actions,
                string? variableKey,
                DateTime? from,
                DateTime? to,
                string? userId,
                string? actorName,
                EnvironmentChangeLogService service,
                CancellationToken cancellationToken) =>
            {
                if (actions is { Length: > 20 })
                    return Results.BadRequest(new
                    {
                        message = "You can filter by a maximum of 20 actions."
                    });

                if (actions is { Length: > 0 })
                {
                    var unknown = actions
                        .Where(a => !string.IsNullOrWhiteSpace(a) && !ValidActions.Contains(a.Trim()))
                        .Distinct()
                        .ToArray();

                    if (unknown.Length > 0)
                        return Results.BadRequest(new
                        {
                            message = $"Unknown action(s): {string.Join(", ", unknown)}."
                        });
                }

                var filter = new EnvironmentChangeHistoryFilter(
                    Actions: actions,
                    VariableKey: variableKey,
                    UserId: userId,
                    ActorName: actorName,
                    From: from,
                    To: to);

                var result = await service.GetHistoryAsync(
                    workspaceId,
                    environmentId,
                    page ?? 1,
                    pageSize ?? 20,
                    filter,
                    cancellationToken);

                return Results.Ok(result);
            })
            .RequireAuthorization();

        app.MapGet(
            "/{environmentId:guid}/history/export",
            async (
                Guid workspaceId,
                Guid environmentId,
                string[]? actions,
                string? variableKey,
                DateTime? from,
                DateTime? to,
                string? userId,
                string? actorName,
                EnvironmentChangeLogService service,
                CancellationToken cancellationToken) =>
            {
                if (from.HasValue && to.HasValue && from.Value.Date > to.Value.Date)
                    return Results.BadRequest(new
                    {
                        message = "'from' must not be later than 'to'."
                    });

                if (actions is { Length: > 20 })
                    return Results.BadRequest(new
                    {
                        message = "You can filter by a maximum of 20 actions."
                    });

                if (actions is { Length: > 0 })
                {
                    var unknown = actions
                        .Where(a => !string.IsNullOrWhiteSpace(a) && !ValidActions.Contains(a.Trim()))
                        .Distinct()
                        .ToArray();

                    if (unknown.Length > 0)
                        return Results.BadRequest(new
                        {
                            message = $"Unknown action(s): {string.Join(", ", unknown)}."
                        });
                }

                var filter = new EnvironmentChangeHistoryFilter(
                    Actions: actions,
                    VariableKey: variableKey,
                    UserId: userId,
                    ActorName: actorName,
                    From: from,
                    To: to);

                var csv = await service.ExportHistoryCsvAsync(
                    workspaceId,
                    environmentId,
                    filter,
                    cancellationToken);

                return Results.File(
                    csv,
                    "text/csv; charset=utf-8",
                    $"environment-history-{environmentId}.csv");
            })
            .RequireAuthorization();

        app.MapGet(
            "/{environmentId:guid}/history/export/json",
            async (
                Guid workspaceId,
                Guid environmentId,
                string[]? actions,
                string? variableKey,
                DateTime? from,
                DateTime? to,
                string? userId,
                string? actorName,
                EnvironmentChangeLogService service,
                CancellationToken cancellationToken) =>
            {
                if (actions is { Length: > 20 })
                    return Results.BadRequest(new
                    {
                        message = "You can filter by a maximum of 20 actions."
                    });

                if (actions is { Length: > 0 })
                {
                    var unknown = actions
                        .Where(a => !string.IsNullOrWhiteSpace(a) && !ValidActions.Contains(a.Trim()))
                        .Distinct()
                        .ToArray();

                    if (unknown.Length > 0)
                        return Results.BadRequest(new
                        {
                            message = $"Unknown action(s): {string.Join(", ", unknown)}."
                        });
                }

                var filter = new EnvironmentChangeHistoryFilter(
                    Actions: actions,
                    VariableKey: variableKey,
                    UserId: userId,
                    ActorName: actorName,
                    From: from,
                    To: to);

                var result = await service.ExportHistoryJsonAsync(
                    workspaceId,
                    environmentId,
                    filter,
                    cancellationToken);

                return Results.Ok(result);
            })
            .RequireAuthorization();

        return app;
    }
}
