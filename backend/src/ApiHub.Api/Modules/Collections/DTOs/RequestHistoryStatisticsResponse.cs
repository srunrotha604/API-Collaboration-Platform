namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record RequestHistoryStatisticsResponse(
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double SuccessRate,
    double AverageDurationMs,
    long? FastestDurationMs,
    long? SlowestDurationMs,
    Dictionary<int, long> StatusCodeDistribution,
    Dictionary<string, long> MethodDistribution
);
