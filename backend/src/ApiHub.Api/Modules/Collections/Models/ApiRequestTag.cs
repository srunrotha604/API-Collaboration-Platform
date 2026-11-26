namespace ApiHub.Api.Modules.Collections.Models;

public class ApiRequestTag
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid CollectionId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Color { get; set; } = "#64748b";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
