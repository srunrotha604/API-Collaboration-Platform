using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Services;
using Microsoft.AspNetCore.Mvc;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class EnvironmentVariableEndpoints
{
    public static RouteGroupBuilder MapEnvironmentVariableEndpoints(
        this RouteGroupBuilder group)
    {
        group.WithTags("Environment Variables");

        // Create variable
        group.MapPost("/", async (
            Guid workspaceId,
            Guid environmentId,
            CreateEnvironmentVariableRequest request,
            EnvironmentVariableService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.CreateAsync(
                    workspaceId,
                    environmentId,
                    request,
                    cancellationToken);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/environments/{environmentId}/variables/{result.Id}",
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

        // List variables
        group.MapGet("/", async (
            Guid workspaceId,
            Guid environmentId,
            EnvironmentVariableService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.GetAllAsync(
                    workspaceId,
                    environmentId,
                    cancellationToken);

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
        });

        // Search/filter variables
        group.MapGet("/search", async (
            Guid workspaceId,
            Guid environmentId,
            [AsParameters] EnvironmentVariableQuery query,
            EnvironmentVariableService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.SearchAsync(
                    workspaceId,
                    environmentId,
                    query,
                    cancellationToken);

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
        });

        // Bulk create/update variables
        group.MapPut("/bulk", async (
            Guid workspaceId,
            Guid environmentId,
            BulkUpdateEnvironmentVariablesRequest request,
            EnvironmentVariableService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.BulkUpdateAsync(
                    workspaceId,
                    environmentId,
                    request,
                    cancellationToken);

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
        });

        // Update variable
        group.MapPut("/{variableId:guid}", async (
            Guid workspaceId,
            Guid environmentId,
            Guid variableId,
            UpdateEnvironmentVariableRequest request,
            EnvironmentVariableService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.UpdateAsync(
                    workspaceId,
                    environmentId,
                    variableId,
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

        // Bulk delete variables
        group.MapDelete("/bulk", async (
            Guid workspaceId,
            Guid environmentId,
            [FromBody] BulkDeleteEnvironmentVariablesRequest request,
            EnvironmentVariableService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.BulkDeleteAsync(
                    workspaceId,
                    environmentId,
                    request,
                    cancellationToken);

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
        });

        // Rename impact preview (read-only, no DB changes)
        group.MapGet("/{variableId:guid}/rename-preview",
            async (
                Guid workspaceId,
                Guid environmentId,
                Guid variableId,
                string newKey,
                EnvironmentVariableService service,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var result = await service.PreviewRenameAsync(
                        workspaceId,
                        environmentId,
                        variableId,
                        newKey,
                        cancellationToken);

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
            });

        // Rename variable (impact scan)
        group.MapPatch("/{variableId:guid}/rename",
            async (
                Guid workspaceId,
                Guid environmentId,
                Guid variableId,
                RenameEnvironmentVariableRequest request,
                EnvironmentVariableService service,
                CancellationToken cancellationToken) =>
            {
                try
                {
                    var result = await service.RenameAsync(
                        workspaceId,
                        environmentId,
                        variableId,
                        request,
                        cancellationToken);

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
                catch (InvalidOperationException ex)
                {
                    return Results.Conflict(new { message = ex.Message });
                }
            });

        // Delete variable
        group.MapDelete("/{variableId:guid}", async (
            Guid workspaceId,
            Guid environmentId,
            Guid variableId,
            EnvironmentVariableService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var deleted = await service.DeleteAsync(
                    workspaceId,
                    environmentId,
                    variableId,
                    cancellationToken);

                return deleted
                    ? Results.NoContent()
                    : Results.NotFound();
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

        return group;
    }
}
