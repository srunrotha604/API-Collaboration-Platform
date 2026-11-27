using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class EnvironmentEndpoints
{
    public static RouteGroupBuilder MapEnvironmentEndpoints(
        this RouteGroupBuilder group)
    {
        group.WithTags("Environments");

        // Create environment
        group.MapPost("/", async (
            Guid workspaceId,
            CreateEnvironmentRequest request,
            EnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.CreateAsync(
                    workspaceId,
                    request,
                    cancellationToken);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/environments/{result.Id}",
                    result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Results.Conflict(new { message = ex.Message });
            }
        });

        // List environments
        group.MapGet("/", async (
            Guid workspaceId,
            EnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.GetAllAsync(
                    workspaceId,
                    cancellationToken);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        // Get environment
        group.MapGet("/{environmentId:guid}", async (
            Guid workspaceId,
            Guid environmentId,
            EnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.GetByIdAsync(
                    workspaceId,
                    environmentId,
                    cancellationToken);

                return result is null
                    ? Results.NotFound()
                    : Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        // Update environment
        group.MapPut("/{environmentId:guid}", async (
            Guid workspaceId,
            Guid environmentId,
            UpdateEnvironmentRequest request,
            EnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.UpdateAsync(
                    workspaceId,
                    environmentId,
                    request,
                    cancellationToken);

                return result is null
                    ? Results.NotFound()
                    : Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return Results.Conflict(new { message = ex.Message });
            }
        });

        // Duplicate environment
        group.MapPost("/{environmentId:guid}/duplicate", async (
            Guid workspaceId,
            Guid environmentId,
            DuplicateEnvironmentRequest request,
            EnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.DuplicateAsync(
                    workspaceId,
                    environmentId,
                    request,
                    cancellationToken);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/environments/{result.Id}",
                    result);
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
            catch (InvalidOperationException ex)
            {
                return Results.Conflict(new { message = ex.Message });
            }
        });

        // Delete environment
        group.MapDelete("/{environmentId:guid}", async (
            Guid workspaceId,
            Guid environmentId,
            EnvironmentService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var deleted = await service.DeleteAsync(
                    workspaceId,
                    environmentId,
                    cancellationToken);

                return deleted
                    ? Results.NoContent()
                    : Results.NotFound();
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        return group;
    }
}
