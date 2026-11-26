using ApiHub.Api.Modules.Identity.Models;

namespace ApiHub.Api.Models;

public class Collection
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string CreatedByUserId { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Workspace Workspace { get; set; } = null!;
    public ApplicationUser CreatedBy { get; set; } = null!;
    public ICollection<CollectionFolder> Folders { get; set; } = [];
    public ICollection<ApiRequest> Requests { get; set; } = [];
}

public class CollectionFolder
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid CollectionId { get; set; }
    public Guid? ParentFolderId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string CreatedByUserId { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public Collection Collection { get; set; } = null!;
    public ICollection<ApiRequest> Requests { get; set; } = [];
}
