namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspaceFailureAnalyticsResponse(
    Guid WorkspaceId,
    long TotalExecutions,
    long FailedExecutions,
    double FailureRate,
    List<WorkspaceCollectionFailureItem> Collections
);

public sealed record WorkspaceCollectionFailureItem(
    Guid CollectionId,
    string CollectionName,
    long TotalExecutions,
    long FailedExecutions,
    double FailureRate,
    DateTime? LastFailedAt,
    string? LastErrorMessage
);
