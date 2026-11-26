namespace ApiHub.Api.Modules.Collections.DTOs;

public sealed record ExecutionLatencyPercentilesResponse(
    Guid CollectionId,
    long SampleCount,
    double? P50Ms,
    double? P95Ms,
    double? P99Ms,
    DateTime? From,
    DateTime? To
);
