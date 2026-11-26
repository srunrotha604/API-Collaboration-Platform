using ApiHub.Api.Modules.Realtime.DTOs;

namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record WorkspaceStateSnapshot(
    Guid WorkspaceId,
    IReadOnlyCollection<WorkspaceUserPresence> OnlineUsers,
    IReadOnlyCollection<WorkspaceActivityEvent> ActiveActivities
);
