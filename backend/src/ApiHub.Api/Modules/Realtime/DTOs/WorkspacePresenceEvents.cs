namespace ApiHub.Api.Modules.Realtime.DTOs;

public sealed record WorkspaceUserPresence(
    string UserId,
    string DisplayName,
    string Email,
    DateTime ConnectedAt
);

public sealed record WorkspacePresenceChangedEvent(
    Guid WorkspaceId,
    WorkspaceUserPresence User,
    string Status
);

public sealed record WorkspacePresenceRemoval(
    Guid WorkspaceId,
    WorkspaceUserPresence User
);
