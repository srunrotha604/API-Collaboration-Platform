namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record CollectionExecutionStatisticsResponse(
    Guid CollectionId,
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double SuccessRate,
    double AverageDurationMs,
    long? FastestDurationMs,
    long? SlowestDurationMs,
    Dictionary<int, long> StatusCodeDistribution,
    Dictionary<string, long> MethodDistribution,
    List<MostExecutedRequestResponse> MostExecutedRequests
);

public sealed record MostExecutedRequestResponse(
    Guid RequestId,
    string RequestName,
    long ExecutionCount
);
