namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspaceRequestUsageResponse(
    Guid WorkspaceId,
    long TotalExecutions,
    List<WorkspaceRequestUsageItem> MostExecuted,
    List<WorkspaceRequestUsageItem> LeastExecuted,
    List<WorkspaceRequestUsageItem> MostFailed
);

public sealed record WorkspaceRequestUsageItem(
    Guid RequestId,
    string RequestName,
    string Method,
    string Url,
    Guid CollectionId,
    string CollectionName,
    long TotalExecutions,
    long FailedExecutions,
    double FailureRate
);
