namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record PerformanceRegressionResponse(
    Guid CollectionId,
    DateTime CurrentPeriodFrom,
    DateTime CurrentPeriodTo,
    DateTime PreviousPeriodFrom,
    DateTime PreviousPeriodTo,
    double RegressionThresholdPercentage,
    List<PerformanceRegressionItemResponse> Regressions
);

public sealed record PerformanceRegressionItemResponse(
    Guid RequestId,
    string RequestName,
    string Method,
    long CurrentExecutionCount,
    long PreviousExecutionCount,
    double CurrentAverageDurationMs,
    double PreviousAverageDurationMs,
    double IncreasePercentage
);
