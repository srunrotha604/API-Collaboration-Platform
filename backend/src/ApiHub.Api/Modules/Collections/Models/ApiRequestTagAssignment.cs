namespace ApiHub.Api.Modules.Collections.Models;

public class ApiRequestTagAssignment
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ApiRequestId { get; set; }

    public Guid TagId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
