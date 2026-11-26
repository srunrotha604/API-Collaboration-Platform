namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspaceAnalyticsDashboardResponse(
    Guid WorkspaceId,
    DateTime GeneratedAt,
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double SuccessRate,
    double FailureRate,
    double AverageDurationMs,
    double HealthScore,
    string HealthStatus,
    List<WorkspaceCollectionAnalyticsItem> TopCollections,
    List<WorkspaceRequestUsageItem> MostExecutedRequests
);
