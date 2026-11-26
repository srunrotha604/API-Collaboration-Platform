namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record ExecutionTimeSeriesResponse(
    string Interval,
    DateTime From,
    DateTime To,
    List<ExecutionTimeSeriesPoint> Points
);

public sealed record ExecutionTimeSeriesPoint(
    DateTime Timestamp,
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double AverageDurationMs
);
