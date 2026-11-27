using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class UnresolvedVariableEndpoints
{
    public static IEndpointRouteBuilder MapUnresolvedVariableEndpoints(
        this IEndpointRouteBuilder app)
    {
        app.MapGet(
            "/api/v1/workspaces/{workspaceId:guid}/environments/{environmentId:guid}/unresolved-variables",
            async (
                Guid workspaceId,
                Guid environmentId,
                UnresolvedVariableService service,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var result = await service.DetectAsync(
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
