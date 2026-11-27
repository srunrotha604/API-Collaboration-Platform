using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Services;

namespace ApiHub.Api.Modules.Environments.Endpoints;

public static class EnvironmentImportExportEndpoints
{
    public static RouteGroupBuilder MapEnvironmentImportExportEndpoints(
        this RouteGroupBuilder group)
    {
        group.WithTags("Environment Import/Export");

        group.MapPost("/{environmentId:guid}/export", async (
            Guid workspaceId,
            Guid environmentId,
            EnvironmentExportRequest request,
            EnvironmentImportExportService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.ExportAsync(
                    workspaceId,
                    environmentId,
                    request.IncludeSecretValues,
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

        group.MapPost("/import", async (
            Guid workspaceId,
            EnvironmentImportRequest request,
            EnvironmentImportExportService service,
            CancellationToken cancellationToken) =>
        {
            try
            {
                var result = await service.ImportAsync(
                    workspaceId,
                    request,
                    cancellationToken);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/environments/{result.EnvironmentId}",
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

        return group;
    }
}
