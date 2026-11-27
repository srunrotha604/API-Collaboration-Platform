using ApiHub.Api.Modules.Identity.Models;

namespace ApiHub.Api.Models;

public class RequestHistory
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ApiRequestId { get; set; }

    public string UserId { get; set; } = string.Empty;

    public string Method { get; set; } = string.Empty;

    public string Url { get; set; } = string.Empty;

    public string? RequestHeaders { get; set; }

    public string? RequestBody { get; set; }

    public int? StatusCode { get; set; }

    public string? ResponseHeaders { get; set; }

    public string? ResponseBody { get; set; }

    public long DurationMs { get; set; }

    public bool IsSuccessful { get; set; }

    public string? ErrorMessage { get; set; }

    public DateTime StartedAt { get; set; } = DateTime.UtcNow;

    public DateTime? CompletedAt { get; set; }

    public string? ReasonPhrase { get; set; }

    public string ResponseHeadersJson { get; set; } = "{}";

    public string? ContentType { get; set; }

    public long? ResponseSizeBytes { get; set; }

    public bool ResponseBodyTruncated { get; set; }

    public string? EnvironmentAuditJson { get; set; }

    public ApplicationUser User { get; set; } = null!;
}
