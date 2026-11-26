namespace ApiHub.Api.Models;

public class ApiRequest
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid CollectionId { get; set; }

    public Guid? FolderId { get; set; }

    public int SortOrder { get; set; } = 0;

    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public string? Summary { get; set; }

    public string? Documentation { get; set; }

    public bool IsDeprecated { get; set; } = false;

    public string? DeprecationMessage { get; set; }

    public string Method { get; set; } = "GET";

    public string Url { get; set; } = string.Empty;

    public string HeadersJson { get; set; } = "{}";

    public string QueryParamsJson { get; set; } = "{}";

    public string? Body { get; set; }

    public string? BodyType { get; set; }

    public string FormDataJson { get; set; } = "[]";

    public Guid? BinaryFileId { get; set; }

    public string CreatedByUserId { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public int Version { get; set; } = 1;

    public Collection Collection { get; set; } = null!;
    public CollectionFolder? Folder { get; set; }
}
