using System.Security.Claims;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Realtime.DTOs;
using ApiHub.Api.Modules.Realtime.Services;
using ApiHub.Api.Modules.Workspaces.Models;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Realtime.Hubs;

[Authorize]
public sealed class WorkspaceHub(
    WorkspaceAuthorizationService authorizationService,
    WorkspaceConnectionTracker connectionTracker,
    WorkspacePresenceService presenceService,
    WorkspaceActivityService activityService,
    AppDbContext db) : Hub
{
    public async Task JoinWorkspace(Guid workspaceId)
    {
        var userId = Context.UserIdentifier;

        if (string.IsNullOrWhiteSpace(userId))
            throw new HubException("Unauthenticated connection.");

        var canView = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!canView)
            throw new HubException(
                "You are not authorized to access this workspace.");

        var groupName = GetWorkspaceGroup(workspaceId);

        var added = connectionTracker.AddWorkspace(
            Context.ConnectionId,
            workspaceId);

        if (!added)
            return;

        try
        {
            await Groups.AddToGroupAsync(
                Context.ConnectionId,
                groupName);
        }
        catch
        {
            connectionTracker.RemoveWorkspace(
                Context.ConnectionId,
                workspaceId);

            throw;
        }

        var user = new WorkspaceUserPresence(
            UserId: userId,
            DisplayName: Context.User?.Identity?.Name ?? userId,
            Email: Context.User?.FindFirst(ClaimTypes.Email)?.Value
                ?? Context.User?.FindFirst("email")?.Value
                ?? string.Empty,
            ConnectedAt: DateTime.UtcNow);

        var becameOnline = presenceService.Connect(
            Context.ConnectionId,
            workspaceId,
            user);

        if (becameOnline)
        {
            await Clients.GroupExcept(
                groupName,
                [Context.ConnectionId]
            ).SendAsync(
                "UserJoined",
                new WorkspacePresenceChangedEvent(workspaceId, user, "Online"));
        }
    }

    public async Task LeaveWorkspace(Guid workspaceId)
    {
        var userId = Context.UserIdentifier;

        if (string.IsNullOrWhiteSpace(userId))
            return;

        var removed = connectionTracker.RemoveWorkspace(
            Context.ConnectionId,
            workspaceId);

        if (!removed)
            return;

        await Groups.RemoveFromGroupAsync(
            Context.ConnectionId,
            GetWorkspaceGroup(workspaceId));

        var user = presenceService.GetOnlineUsers(workspaceId)
            .FirstOrDefault(x => x.UserId == userId);

        var becameOffline = presenceService.Disconnect(
            Context.ConnectionId,
            workspaceId,
            userId);

        if (becameOffline && user is not null)
        {
            await Clients.Group(GetWorkspaceGroup(workspaceId))
                .SendAsync(
                    "UserLeft",
                    new WorkspacePresenceChangedEvent(
                        workspaceId,
                        user,
                        "Offline"));
        }
    }

    public async Task<IReadOnlyCollection<WorkspaceUserPresence>> GetOnlineUsers(
        Guid workspaceId)
    {
        var userId = Context.UserIdentifier;

        if (string.IsNullOrWhiteSpace(userId))
            throw new HubException("Unauthorized.");

        var joinedWorkspaces = connectionTracker.GetWorkspaces(Context.ConnectionId);

        if (!joinedWorkspaces.Contains(workspaceId))
            throw new HubException(
                "Join this workspace before requesting its presence.");

        var canView = await authorizationService.CanViewAsync(workspaceId, userId);

        if (!canView)
            throw new HubException("You do not have access to this workspace.");

        return presenceService.GetOnlineUsers(workspaceId);
    }

    public async Task StartTyping(Guid workspaceId, Guid apiRequestId)
    {
        await EnsureRequestAccess(workspaceId, apiRequestId);

        var userId = Context.UserIdentifier!;
        var displayName = Context.User?.Identity?.Name ?? userId;

        var activity = new WorkspaceActivityEvent(
            workspaceId,
            apiRequestId,
            userId,
            displayName,
            "Typing");

        var becameActive = activityService.Start(Context.ConnectionId, activity);

        if (becameActive)
        {
            await Clients.GroupExcept(
                GetWorkspaceGroup(workspaceId),
                [Context.ConnectionId]
            ).SendAsync("UserStartedTyping", activity);
        }
    }

    public async Task StopTyping(Guid workspaceId, Guid apiRequestId)
    {
        var userId = Context.UserIdentifier;

        if (string.IsNullOrWhiteSpace(userId))
            throw new HubException("Unauthorized.");

        var displayName = Context.User?.Identity?.Name ?? userId;

        var becameInactive = activityService.Stop(
            Context.ConnectionId,
            workspaceId,
            apiRequestId,
            userId,
            "Typing");

        if (becameInactive)
        {
            await Clients.Group(GetWorkspaceGroup(workspaceId))
                .SendAsync(
                    "UserStoppedTyping",
                    new WorkspaceActivityEvent(
                        workspaceId,
                        apiRequestId,
                        userId,
                        displayName,
                        "Typing"));
        }
    }

    public async Task StartEditing(Guid workspaceId, Guid apiRequestId)
    {
        await EnsureRequestAccess(workspaceId, apiRequestId);

        var userId = Context.UserIdentifier!;
        var displayName = Context.User?.Identity?.Name ?? userId;

        var activity = new WorkspaceActivityEvent(
            workspaceId,
            apiRequestId,
            userId,
            displayName,
            "Editing");

        var becameActive = activityService.Start(Context.ConnectionId, activity);

        if (becameActive)
        {
            await Clients.GroupExcept(
                GetWorkspaceGroup(workspaceId),
                [Context.ConnectionId]
            ).SendAsync("UserStartedEditing", activity);
        }
    }

    public async Task StopEditing(Guid workspaceId, Guid apiRequestId)
    {
        var userId = Context.UserIdentifier;

        if (string.IsNullOrWhiteSpace(userId))
            throw new HubException("Unauthorized.");

        var displayName = Context.User?.Identity?.Name ?? userId;

        var becameInactive = activityService.Stop(
            Context.ConnectionId,
            workspaceId,
            apiRequestId,
            userId,
            "Editing");

        if (becameInactive)
        {
            await Clients.Group(GetWorkspaceGroup(workspaceId))
                .SendAsync(
                    "UserStoppedEditing",
                    new WorkspaceActivityEvent(
                        workspaceId,
                        apiRequestId,
                        userId,
                        displayName,
                        "Editing"));
        }
    }

    public async Task<WorkspaceStateSnapshot> GetWorkspaceState(Guid workspaceId)
    {
        var userId = Context.UserIdentifier;

        if (string.IsNullOrWhiteSpace(userId))
            throw new HubException("Unauthorized.");

        var joinedWorkspaces = connectionTracker.GetWorkspaces(Context.ConnectionId);

        if (!joinedWorkspaces.Contains(workspaceId))
            throw new HubException("Join this workspace first.");

        var canView = await authorizationService.CanViewAsync(workspaceId, userId);

        if (!canView)
            throw new HubException("You do not have access to this workspace.");

        return new WorkspaceStateSnapshot(
            workspaceId,
            presenceService.GetOnlineUsers(workspaceId),
            activityService.GetActiveActivities(workspaceId));
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var stoppedActivities = activityService.StopAll(Context.ConnectionId);

        foreach (var activity in stoppedActivities)
        {
            var eventName = activity.Activity == "Typing"
                ? "UserStoppedTyping"
                : "UserStoppedEditing";

            await Clients.Group(GetWorkspaceGroup(activity.WorkspaceId))
                .SendAsync(
                    eventName,
                    new WorkspaceActivityEvent(
                        activity.WorkspaceId,
                        activity.ApiRequestId,
                        activity.UserId,
                        activity.DisplayName,
                        activity.Activity));
        }

        var removals = presenceService.DisconnectAll(Context.ConnectionId);

        connectionTracker.RemoveConnection(Context.ConnectionId);

        foreach (var removal in removals)
        {
            await Clients.Group(GetWorkspaceGroup(removal.WorkspaceId))
                .SendAsync(
                    "UserLeft",
                    new WorkspacePresenceChangedEvent(
                        removal.WorkspaceId,
                        removal.User,
                        "Offline"));
        }

        await base.OnDisconnectedAsync(exception);
    }

    public static string GetWorkspaceGroup(Guid workspaceId) =>
        $"workspace:{workspaceId}";

    private async Task EnsureRequestAccess(Guid workspaceId, Guid apiRequestId)
    {
        var userId = Context.UserIdentifier;

        if (string.IsNullOrWhiteSpace(userId))
            throw new HubException("Unauthorized.");

        var joinedWorkspaces = connectionTracker.GetWorkspaces(Context.ConnectionId);

        if (!joinedWorkspaces.Contains(workspaceId))
            throw new HubException("Join this workspace first.");

        var canView = await authorizationService.CanViewAsync(workspaceId, userId);

        if (!canView)
            throw new HubException("You do not have access to this workspace.");

        var requestExists = await db.ApiRequests.AnyAsync(r =>
            r.Id == apiRequestId &&
            r.Collection.WorkspaceId == workspaceId);

        if (!requestExists)
            throw new HubException("API request not found.");
    }
}
