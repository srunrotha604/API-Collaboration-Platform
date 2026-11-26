namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record SlowRequestStatisticsResponse(
    Guid CollectionId,
    long ThresholdMs,
    long TotalExecutions,
    long SlowExecutions,
    double SlowExecutionPercentage,
    double AverageSlowDurationMs,
    List<SlowRequestItemResponse> SlowestRequests
);

public sealed record SlowRequestItemResponse(
    Guid RequestId,
    string RequestName,
    string Method,
    string Url,
    long DurationMs,
    int? StatusCode,
    DateTime StartedAt
);
