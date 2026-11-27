using ApiHub.Api.Modules.Identity.Models;

namespace ApiHub.Api.Modules.Environments.Models;

public class EnvironmentChangeLog
{
    public Guid Id { get; set; } = Guid.NewGuid();

    public Guid EnvironmentId { get; set; }

    public string UserId { get; set; } = string.Empty;

    public string Action { get; set; } = string.Empty;

    public string? VariableKey { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ApplicationUser User { get; set; } = null!;
}
