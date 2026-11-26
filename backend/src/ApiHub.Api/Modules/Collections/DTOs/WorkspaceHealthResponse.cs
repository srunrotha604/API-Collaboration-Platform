namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspaceHealthResponse(
    Guid WorkspaceId,
    double HealthScore,
    string HealthStatus,
    long TotalExecutions,
    long SuccessfulExecutions,
    long FailedExecutions,
    double SuccessRate,
    double AverageDurationMs
);
