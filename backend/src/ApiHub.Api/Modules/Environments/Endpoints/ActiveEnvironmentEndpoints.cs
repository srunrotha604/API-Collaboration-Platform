using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class ActiveEnvironmentEndpoints
{
    public static RouteGroupBuilder MapActiveEnvironmentEndpoints(
        this RouteGroupBuilder group)
    {
        group.WithTags("Active Environment");

        // Get current user's active environment
        group.MapGet("/", async (
            Guid workspaceId,
            ActiveEnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var environmentId = await service.GetActiveEnvironmentAsync(
                    workspaceId,
                    cancellationToken);

                return Results.Ok(new { ActiveEnvironmentId = environmentId });
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        // Select active environment
        group.MapPut("/", async (
            Guid workspaceId,
            SetActiveEnvironmentRequest request,
            ActiveEnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var environmentId = await service.SetActiveEnvironmentAsync(
                    workspaceId,
                    request.EnvironmentId,
                    cancellationToken);

                return Results.Ok(new { ActiveEnvironmentId = environmentId });
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (KeyNotFoundException ex)
            {
                return Results.NotFound(new { message = ex.Message });
            }
        });

        // Clear active environment
        group.MapDelete("/", async (
            Guid workspaceId,
            ActiveEnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                await service.ClearActiveEnvironmentAsync(
                    workspaceId,
                    cancellationToken);

                return Results.NoContent();
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        return group;
    }
}
