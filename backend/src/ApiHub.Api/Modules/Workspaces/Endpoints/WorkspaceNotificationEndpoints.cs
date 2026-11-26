using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;

namespace ApiHub.Api.Modules.Workspaces.Endpoints;

public static class WorkspaceNotificationEndpoints
{
    public static RouteGroupBuilder MapWorkspaceNotificationEndpoints(
        this RouteGroupBuilder group)
    {
        group.MapGet("/", async (
            Guid workspaceId,
            int? page,
            int? pageSize,
            ICurrentUserService currentUser,
            WorkspaceNotificationService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetMyNotificationsAsync(
                    currentUser.UserId,
                    workspaceId,
                    page ?? 1,
                    pageSize ?? 20,
                    cancellationToken);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        group.MapPatch("/{notificationId:guid}/read", async (
            Guid notificationId,
            ICurrentUserService currentUser,
            WorkspaceNotificationService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            var updated = await service.MarkAsReadAsync(
                notificationId,
                currentUser.UserId,
                cancellationToken);

            return updated ? Results.NoContent() : Results.NotFound();
        });

        group.MapPatch("/read-all", async (
            Guid workspaceId,
            ICurrentUserService currentUser,
            WorkspaceNotificationService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var count = await service.MarkAllAsReadAsync(
                    currentUser.UserId,
                    workspaceId,
                    cancellationToken);

                return Results.Ok(new { UpdatedCount = count });
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        return group;
    }
}
