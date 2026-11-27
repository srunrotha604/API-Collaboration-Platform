using ApiHub.Api.Modules.Environments.DTOs;

namespace ApiHub.Api.Modules.Collections.Models;

public sealed record RequestExecutionResult(
    Guid ExecutionId,
    Guid ApiRequestId,
    string Method,
    string Url,
    int? StatusCode,
    string? ReasonPhrase,
    Dictionary<string, string[]> ResponseHeaders,
    string? ResponseBody,
    string? ContentType,
    long DurationMs,
    bool IsSuccessful,
    string? ErrorMessage,
    DateTime StartedAt,
    DateTime CompletedAt,
    bool ResponseBodyTruncated = false,
    long? ResponseSizeBytes = null,
    EnvironmentResolutionAuditDto? EnvironmentAudit = null
);
