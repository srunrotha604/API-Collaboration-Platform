namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspaceExecutionAnalyticsResponse(
    Guid WorkspaceId,
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double SuccessRate,
    double AverageDurationMs,
    List<WorkspaceCollectionAnalyticsItem> Collections
);

public sealed record WorkspaceCollectionAnalyticsItem(
    Guid CollectionId,
    string CollectionName,
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double SuccessRate,
    double AverageDurationMs
);
