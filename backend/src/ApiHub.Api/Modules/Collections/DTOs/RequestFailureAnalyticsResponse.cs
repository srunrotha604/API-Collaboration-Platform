namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record RequestFailureAnalyticsResponse(
    Guid CollectionId,
    long TotalExecutions,
    long FailedExecutions,
    double FailureRate,
    List<RequestFailureItemResponse> Requests
);

public sealed record RequestFailureItemResponse(
    Guid RequestId,
    string RequestName,
    string Method,
    string Url,
    long TotalExecutions,
    long FailedExecutions,
    double FailureRate,
    DateTime? LastFailedAt,
    string? LastErrorMessage,
    Dictionary<int, long> StatusCodeDistribution
);
