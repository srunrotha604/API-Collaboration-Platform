using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class EnvironmentVariableUsageEndpoints
{
    public static IEndpointRouteBuilder MapEnvironmentVariableUsageEndpoints(
        this IEndpointRouteBuilder app)
    {
        app.MapGet(
            "/api/v1/workspaces/{workspaceId:guid}/environments/{environmentId:guid}/usage",
            async (
                Guid workspaceId,
                Guid environmentId,
                EnvironmentVariableUsageService service,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var result = await service.GetUsageAsync(
                        workspaceId,
                        environmentId,
                        cancellationToken
                    );

                    return Results.Ok(result);
                }
                catch (UnauthorizedAccessException)
                {
                    return Results.Forbid();
                }
                catch (KeyNotFoundException ex)
                {
                    return Results.NotFound(new { message = ex.Message });
                }
            })
            .RequireAuthorization();

        return app;
    }
}
