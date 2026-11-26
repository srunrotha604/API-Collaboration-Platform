using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class ApiRequestEndpoints
{
    public static RouteGroupBuilder MapApiRequestEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPost("/", async (
            Guid workspaceId,
            Guid collectionId,
            CreateApiRequestRequest request,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await requestService.CreateAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    request);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/collections/{collectionId}/requests/{result.Id}",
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
            int? page,
            int? pageSize,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await requestService.ListAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    page ?? 1,
                    pageSize ?? 20);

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

        endpoints.MapGet("/search", async (
            Guid workspaceId,
            Guid collectionId,
            string? search,
            string? method,
            int? page,
            int? pageSize,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var request = new SearchApiRequestsRequest(
                    search,
                    method,
                    page ?? 1,
                    pageSize ?? 20);

                var result = await requestService.SearchAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    request);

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
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await requestService.GetByIdAsync(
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

        endpoints.MapGet("/root", async (
            Guid workspaceId,
            Guid collectionId,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await requestService.ListRootAsync(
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

        endpoints.MapGet("/folder/{folderId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid folderId,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await requestService.ListByFolderAsync(
                    workspaceId,
                    collectionId,
                    folderId,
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

        endpoints.MapPost("/{id:guid}/duplicate", async (
            Guid workspaceId,
            Guid collectionId,
            Guid id,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await requestService.DuplicateAsync(
                    workspaceId,
                    collectionId,
                    id,
                    currentUser.UserId);

                return result is null
                    ? Results.NotFound()
                    : Results.Created(
                        $"/api/v1/workspaces/{workspaceId}/collections/{collectionId}/requests/{result.Id}",
                        result);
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
            MoveApiRequestRequest request,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var moved = await requestService.MoveAsync(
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
        });

        endpoints.MapPatch("/{id:guid}/reorder", async (
            Guid workspaceId,
            Guid collectionId,
            Guid id,
            ReorderApiRequestRequest request,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await requestService.ReorderAsync(
                    workspaceId,
                    collectionId,
                    id,
                    currentUser.UserId,
                    request.NewPosition);

                return result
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
        });

        endpoints.MapDelete("/{id:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid id,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var deleted = await requestService.DeleteAsync(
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

        endpoints.MapPut("/{id:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid id,
            UpdateApiRequestRequest request,
            ICurrentUserService currentUser,
            ApiRequestService requestService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await requestService.UpdateAsync(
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
            catch (DbUpdateConcurrencyException)
            {
                return Results.Conflict(new
                {
                    message = "This API request was modified by another user.",
                    code = "REQUEST_VERSION_CONFLICT"
                });
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        });

        return endpoints;
    }
}
