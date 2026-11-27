using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class EnvironmentDiagnosticsEndpoints
{
    public static RouteGroupBuilder MapEnvironmentDiagnosticsEndpoints(
        this RouteGroupBuilder group)
    {
        group.WithTags("Environment Diagnostics");

        group.MapPost("/", async (
            Guid workspaceId,
            EnvironmentDiagnosticsRequest request,
            EnvironmentDiagnosticsService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.DiagnoseAsync(
                    workspaceId,
                    request.Url,
                    request.HeadersJson,
                    request.QueryParamsJson,
                    request.Body,
                    cancellationToken);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        return group;
    }
}

public sealed record EnvironmentDiagnosticsRequest(
    string? Url,
    string? HeadersJson,
    string? QueryParamsJson,
    string? Body
);
