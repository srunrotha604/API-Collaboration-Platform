namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record RequestHealthResponse(
    Guid CollectionId,
    long TotalRequests,
    List<RequestHealthItemResponse> Requests
);

public sealed record RequestHealthItemResponse(
    Guid RequestId,
    string RequestName,
    string Method,
    double HealthScore,
    string HealthStatus,
    long TotalExecutions,
    double SuccessRate,
    double AverageDurationMs,
    double FailureRate
);
