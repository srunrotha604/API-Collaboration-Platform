using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class CollectionEndpoints
{
    public static RouteGroupBuilder MapCollectionEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPost("/", async (
            Guid workspaceId,
            CreateCollectionRequest request,
            ICurrentUserService currentUser,
            CollectionService collectionService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await collectionService.CreateAsync(
                    workspaceId,
                    currentUser.UserId,
                    request);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/collections/{result.Id}",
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
        });

        endpoints.MapGet("/", async (
            Guid workspaceId,
            ICurrentUserService currentUser,
            CollectionService collectionService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await collectionService.ListAsync(
                    workspaceId,
                    currentUser.UserId);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        endpoints.MapGet("/{id:guid}", async (
            Guid workspaceId,
            Guid id,
            ICurrentUserService currentUser,
            CollectionService collectionService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await collectionService.GetByIdAsync(
                    workspaceId,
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
            Guid id,
            UpdateCollectionRequest request,
            ICurrentUserService currentUser,
            CollectionService collectionService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await collectionService.UpdateAsync(
                    workspaceId,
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
            Guid id,
            ICurrentUserService currentUser,
            CollectionService collectionService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var deleted = await collectionService.DeleteAsync(
                    workspaceId,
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

        return endpoints;
    }
}
