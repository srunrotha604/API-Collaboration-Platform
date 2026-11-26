namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record CollectionHealthResponse(
    Guid CollectionId,
    double HealthScore,
    string HealthStatus,
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double SuccessRate,
    double AverageDurationMs
);
