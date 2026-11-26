using ApiHub.Api.Data;
using ApiHub.Api.Modules.Realtime.Hubs;
using ApiHub.Api.Modules.Workspaces.DTOs;
using ApiHub.Api.Modules.Workspaces.Models;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Workspaces.Services;

public sealed class WorkspaceNotificationService(
    AppDbContext db,
    IHubContext<WorkspaceHub> hubContext)
{
    public async Task CreateForWorkspaceMembersAsync(
        Guid workspaceId,
        string actorUserId,
        string type,
        string message,
        string? resourceType,
        Guid? resourceId,
        CancellationToken cancellationToken = default)
    {
        var memberIds = await db.WorkspaceMembers
            .Where(x => x.WorkspaceId == workspaceId)
            .Where(x => x.UserId != actorUserId)
            .Select(x => x.UserId)
            .ToListAsync(cancellationToken);

        if (memberIds.Count == 0)
            return;

        var now = DateTime.UtcNow;

        var notifications = memberIds.Select(userId =>
            new WorkspaceNotification
            {
                WorkspaceId = workspaceId,
                UserId = userId,
                ActorUserId = actorUserId,
                Type = type,
                Message = message,
                ResourceType = resourceType,
                ResourceId = resourceId,
                CreatedAt = now
            }).ToList();

        db.WorkspaceNotifications.AddRange(notifications);

        await db.SaveChangesAsync(cancellationToken);

        foreach (var notification in notifications)
        {
            await hubContext.Clients
                .Group(WorkspaceHub.GetWorkspaceGroup(workspaceId))
                .SendAsync(
                    "WorkspaceNotificationReceived",
                    MapToResponse(notification),
                    cancellationToken);
        }
    }

    public async Task<NotificationListResponse> GetMyNotificationsAsync(
        string userId,
        Guid workspaceId,
        int page = 1,
        int pageSize = 20,
        CancellationToken cancellationToken = default)
    {
        var isMember = await db.WorkspaceMembers.AnyAsync(
            x => x.WorkspaceId == workspaceId && x.UserId == userId,
            cancellationToken);

        if (!isMember)
            throw new UnauthorizedAccessException();

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.WorkspaceNotifications
            .Where(x => x.WorkspaceId == workspaceId && x.UserId == userId);

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(x => x.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => MapToResponse(x))
            .ToListAsync(cancellationToken);

        return new NotificationListResponse(
            items,
            page,
            pageSize,
            totalCount,
            (int)Math.Ceiling(totalCount / (double)pageSize));
    }

    public async Task<bool> MarkAsReadAsync(
        Guid notificationId,
        string userId,
        CancellationToken cancellationToken = default)
    {
        var notification = await db.WorkspaceNotifications
            .FirstOrDefaultAsync(
                x => x.Id == notificationId && x.UserId == userId,
                cancellationToken);

        if (notification is null)
            return false;

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            notification.ReadAt = DateTime.UtcNow;

            await db.SaveChangesAsync(cancellationToken);
        }

        return true;
    }

    public async Task<int> MarkAllAsReadAsync(
        string userId,
        Guid workspaceId,
        CancellationToken cancellationToken = default)
    {
        var isMember = await db.WorkspaceMembers.AnyAsync(
            x => x.WorkspaceId == workspaceId && x.UserId == userId,
            cancellationToken);

        if (!isMember)
            throw new UnauthorizedAccessException();

        var now = DateTime.UtcNow;

        return await db.WorkspaceNotifications
            .Where(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == userId &&
                !x.IsRead)
            .ExecuteUpdateAsync(
                setters => setters
                    .SetProperty(x => x.IsRead, true)
                    .SetProperty(x => x.ReadAt, now),
                cancellationToken);
    }

    private static WorkspaceNotificationResponse MapToResponse(
        WorkspaceNotification notification) =>
        new(
            notification.Id,
            notification.WorkspaceId,
            notification.ActorUserId,
            notification.Type,
            notification.Message,
            notification.ResourceType,
            notification.ResourceId,
            notification.IsRead,
            notification.CreatedAt,
            notification.ReadAt);
}
