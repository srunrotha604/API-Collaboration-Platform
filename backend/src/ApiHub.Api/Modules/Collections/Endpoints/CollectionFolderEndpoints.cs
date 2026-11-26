using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class CollectionFolderEndpoints
{
    public static RouteGroupBuilder MapCollectionFolderEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPost("/", async (
            Guid workspaceId,
            Guid collectionId,
            CreateCollectionFolderRequest request,
            ICurrentUserService currentUser,
            CollectionFolderService folderService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await folderService.CreateAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    request);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/collections/{collectionId}/folders/{result.Id}",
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
            ICurrentUserService currentUser,
            CollectionFolderService folderService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await folderService.ListAsync(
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

        endpoints.MapGet("/tree", async (
            Guid workspaceId,
            Guid collectionId,
            ICurrentUserService currentUser,
            CollectionFolderService folderService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await folderService.GetTreeAsync(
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

        endpoints.MapGet("/{id:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid id,
            ICurrentUserService currentUser,
            CollectionFolderService folderService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await folderService.GetByIdAsync(
                    workspaceId,
                    collectionId,
                    id,
                    currentUser.UserId);

                return result is null
                    ? Results.NotFound()
                    : Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        endpoints.MapPut("/{id:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid id,
            UpdateCollectionFolderRequest request,
            ICurrentUserService currentUser,
            CollectionFolderService folderService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await folderService.UpdateAsync(
                    workspaceId,
                    collectionId,
                    id,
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

        endpoints.MapDelete("/{id:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid id,
            ICurrentUserService currentUser,
            CollectionFolderService folderService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var deleted = await folderService.DeleteAsync(
                    workspaceId,
                    collectionId,
                    id,
                    currentUser.UserId);

                return deleted
                    ? Results.NoContent()
                    : Results.NotFound();
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        endpoints.MapPatch("/{id:guid}/move", async (
            Guid workspaceId,
            Guid collectionId,
            Guid id,
            MoveCollectionFolderRequest request,
            ICurrentUserService currentUser,
            CollectionFolderService folderService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var moved = await folderService.MoveAsync(
                    workspaceId,
                    collectionId,
                    id,
                    currentUser.UserId,
                    request);

                return moved
                    ? Results.NoContent()
                    : Results.NotFound();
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

        return endpoints;
    }
}
