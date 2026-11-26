using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class ApiRequestTagEndpoints
{
    public static RouteGroupBuilder MapApiRequestTagEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPost("/", async (
            Guid workspaceId,
            Guid collectionId,
            CreateApiRequestTagRequest request,
            ICurrentUserService currentUser,
            ApiRequestTagService tagService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await tagService.CreateAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    request);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/collections/{collectionId}/tags/{result.Id}",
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

        endpoints.MapGet("/", async (
            Guid workspaceId,
            Guid collectionId,
            ICurrentUserService currentUser,
            ApiRequestTagService tagService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await tagService.ListAsync(
                    workspaceId,
                    collectionId,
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

        endpoints.MapPut("/{tagId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid tagId,
            CreateApiRequestTagRequest request,
            ICurrentUserService currentUser,
            ApiRequestTagService tagService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await tagService.UpdateAsync(
                    workspaceId,
                    collectionId,
                    tagId,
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
            catch (InvalidOperationException ex)
            {
                return Results.Conflict(new { message = ex.Message });
            }
        });

        endpoints.MapDelete("/{tagId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid tagId,
            ICurrentUserService currentUser,
            ApiRequestTagService tagService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await tagService.DeleteAsync(
                    workspaceId,
                    collectionId,
                    tagId,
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
