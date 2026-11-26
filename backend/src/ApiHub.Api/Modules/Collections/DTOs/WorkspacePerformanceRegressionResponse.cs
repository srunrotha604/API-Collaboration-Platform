namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspacePerformanceRegressionResponse(
    Guid WorkspaceId,
    DateTime CurrentPeriodFrom,
    DateTime CurrentPeriodTo,
    DateTime PreviousPeriodFrom,
    DateTime PreviousPeriodTo,
    double RegressionThresholdPercentage,
    double CurrentAverageDurationMs,
    double PreviousAverageDurationMs,
    double LatencyIncreasePercentage,
    double CurrentSuccessRate,
    double PreviousSuccessRate,
    double SuccessRateChangePercentagePoints,
    long CurrentExecutionCount,
    long PreviousExecutionCount,
    double ExecutionVolumeChangePercentage,
    bool IsPerformanceRegression
);
