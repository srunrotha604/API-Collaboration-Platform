namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspacePerformanceRankingResponse(
    Guid WorkspaceId,
    List<WorkspacePerformanceRankingItem> MostExecuted,
    List<WorkspacePerformanceRankingItem> Fastest,
    List<WorkspacePerformanceRankingItem> LowestSuccessRate
);

public sealed record WorkspacePerformanceRankingItem(
    Guid CollectionId,
    string CollectionName,
    long TotalExecutions,
    double AverageDurationMs,
    double SuccessRate,
    double FailureRate
);
