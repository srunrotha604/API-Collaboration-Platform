namespace ApiHub.Api.Modules.Collections.Models;

public sealed record RequestHistoryResponse(
    Guid Id,
    Guid ApiRequestId,
    string UserId,
    string Method,
    string Url,
    int? StatusCode,
    long DurationMs,
    bool IsSuccessful,
    string? ErrorMessage,
    DateTime StartedAt,
    DateTime? CompletedAt,
    string? ReasonPhrase,
    Dictionary<string, string[]> ResponseHeaders,
    string? ContentType,
    long? ResponseSizeBytes,
    bool ResponseBodyTruncated
);
