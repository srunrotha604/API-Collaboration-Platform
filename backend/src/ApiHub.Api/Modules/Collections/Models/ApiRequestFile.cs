namespace ApiHub.Api.Modules.Collections.Models;

public sealed class ApiRequestFile
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ApiRequestId { get; set; }

    public string OriginalFileName { get; set; } = string.Empty;

    public string StorageKey { get; set; } = string.Empty;

    public string ContentType { get; set; } = "application/octet-stream";

    public long SizeBytes { get; set; }

    public string UploadedByUserId { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
