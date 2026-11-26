using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class RequestHistoryEndpoints
{
    public static RouteGroupBuilder MapRequestHistoryEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapGet("/", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            int? page,
            int? pageSize,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await historyService.ListAsync(
                    workspaceId,
                    collectionId,
                    requestId,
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

        endpoints.MapGet("/{historyId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            Guid historyId,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await historyService.GetByIdAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    historyId,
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

        return endpoints;
    }
}
