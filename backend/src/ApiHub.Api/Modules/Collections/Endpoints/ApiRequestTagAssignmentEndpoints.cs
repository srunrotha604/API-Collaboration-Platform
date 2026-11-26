using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class ApiRequestTagAssignmentEndpoints
{
    public static RouteGroupBuilder MapApiRequestTagAssignmentEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPut("/{requestId:guid}/tags", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            AssignApiRequestTagsRequest request,
            ICurrentUserService currentUser,
            ApiRequestTagAssignmentService service) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.AssignAsync(
                    workspaceId,
                    collectionId,
                    requestId,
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
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        });

        endpoints.MapGet("/{requestId:guid}/tags", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            ICurrentUserService currentUser,
            ApiRequestTagAssignmentService service) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetAssignedAsync(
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

        endpoints.MapGet("/by-tag/{tagId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid tagId,
            int? page,
            int? pageSize,
            ICurrentUserService currentUser,
            ApiRequestTagAssignmentService service) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetRequestsByTagAsync(
                    workspaceId,
                    collectionId,
                    tagId,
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

        return endpoints;
    }
}
