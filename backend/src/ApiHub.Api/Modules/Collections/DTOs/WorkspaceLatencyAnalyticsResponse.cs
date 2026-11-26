namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record WorkspaceLatencyAnalyticsResponse(
    Guid WorkspaceId,
    long SampleCount,
    double? P50Ms,
    double? P95Ms,
    double? P99Ms,
    double? AverageDurationMs,
    List<WorkspaceCollectionLatencyItem> SlowestCollections
);

public sealed record WorkspaceCollectionLatencyItem(
    Guid CollectionId,
    string CollectionName,
    long SampleCount,
    double AverageDurationMs,
    double P95Ms
);
