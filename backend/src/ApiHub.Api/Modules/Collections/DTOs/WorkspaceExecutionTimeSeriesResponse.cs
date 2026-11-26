namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspaceExecutionTimeSeriesResponse(
    Guid WorkspaceId,
    string Interval,
    DateTime From,
    DateTime To,
    List<WorkspaceExecutionTimeSeriesPoint> Points
);

public sealed record WorkspaceExecutionTimeSeriesPoint(
    DateTime Timestamp,
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double AverageDurationMs
);
