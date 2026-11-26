namespace ApiHub.Api.Models;

public class ApiRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid CollectionId { get; set; }

    public Guid? FolderId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public string Method { get; set; } = "GET";

    public string Url { get; set; } = string.Empty;

    public string HeadersJson { get; set; } = "{}";

    public string QueryParamsJson { get; set; } = "{}";

    public string? Body { get; set; }

    public string? BodyType { get; set; }

    public string CreatedByUserId { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Collection Collection { get; set; } = null!;
    public CollectionFolder? Folder { get; set; }
}
