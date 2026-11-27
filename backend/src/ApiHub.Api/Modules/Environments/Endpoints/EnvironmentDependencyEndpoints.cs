using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class EnvironmentDependencyEndpoints
{
    public static IEndpointRouteBuilder MapEnvironmentDependencyEndpoints(
        this IEndpointRouteBuilder app)
    {
        app.MapGet(
            "/api/v1/workspaces/{workspaceId:guid}/environments/{environmentId:guid}/dependencies",
            async (
                Guid workspaceId,
                Guid environmentId,
                EnvironmentDependencyService service,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var result = await service.GetDependenciesAsync(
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
