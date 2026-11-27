using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Exceptions;
using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class EnvironmentResolutionPreviewEndpoints
{
    public static IEndpointRouteBuilder MapEnvironmentResolutionPreviewEndpoints(
        this IEndpointRouteBuilder app)
    {
        app.MapPost(
            "/api/v1/workspaces/{workspaceId:guid}/environments/{environmentId:guid}/resolution-preview",
            async (
                Guid workspaceId,
                Guid environmentId,
                EnvironmentResolutionPreviewRequest request,
                EnvironmentResolutionPreviewService service,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var result = await service.PreviewAsync(
                        workspaceId,
                        environmentId,
                        request.Input,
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
                catch (ArgumentException ex)
                {
                    return Results.BadRequest(new { message = ex.Message });
                }
                catch (EnvironmentResolutionException ex)
                {
                    return Results.BadRequest(new
                    {
                        error = ex.ErrorCode,
                        message = ex.Message
                    });
                }
            })
            .RequireAuthorization();

        return app;
    }
}
