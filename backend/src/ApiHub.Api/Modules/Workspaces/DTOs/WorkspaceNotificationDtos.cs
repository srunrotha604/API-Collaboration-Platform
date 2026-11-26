namespace ApiHub.Api.Modules.Workspaces.DTOs;

public sealed record WorkspaceNotificationResponse(
    Guid Id,
    Guid WorkspaceId,
    string ActorUserId,
    string Type,
    string Message,
    string? ResourceType,
    Guid? ResourceId,
    bool IsRead,
    DateTime CreatedAt,
    DateTime? ReadAt
);

public sealed record NotificationListResponse(
    List<WorkspaceNotificationResponse> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages
);
