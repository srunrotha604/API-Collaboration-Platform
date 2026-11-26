namespace ApiHub.Api.Modules.Collections.Models;

public class ApiRequestExample
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid ApiRequestId { get; set; }

    public string Name { get; set; } = string.Empty;

    public int StatusCode { get; set; } = 200;

    public string HeadersJson { get; set; } = "{}";

    public string? Body { get; set; }

    public string? Description { get; set; }

    public string CreatedByUserId { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
