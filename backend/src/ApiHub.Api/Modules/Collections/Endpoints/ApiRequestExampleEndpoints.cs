using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class ApiRequestExampleEndpoints
{
    public static RouteGroupBuilder MapApiRequestExampleEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPost("/", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            CreateApiRequestExampleRequest request,
            ICurrentUserService currentUser,
            ApiRequestExampleService service) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.CreateAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId,
                    request);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/collections/{collectionId}/requests/{requestId}/examples/{result.Id}",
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
        });

        endpoints.MapGet("/", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            ICurrentUserService currentUser,
            ApiRequestExampleService service) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.ListAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId);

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

        endpoints.MapPut("/{exampleId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            Guid exampleId,
            UpdateApiRequestExampleRequest request,
            ICurrentUserService currentUser,
            ApiRequestExampleService service) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.UpdateAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    exampleId,
                    currentUser.UserId,
                    request);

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
        });

        endpoints.MapDelete("/{exampleId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            Guid exampleId,
            ICurrentUserService currentUser,
            ApiRequestExampleService service) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.DeleteAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    exampleId,
                    currentUser.UserId);

                return result
                    ? Results.NoContent()
                    : Results.NotFound();
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        return endpoints;
    }
}
