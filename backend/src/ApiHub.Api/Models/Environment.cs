namespace ApiHub.Api.Models;

public class ApiEnvironment
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public Guid WorkspaceId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Workspace Workspace { get; set; } = null!;
    public ICollection<EnvironmentVariable> Variables { get; set; } = [];
}

public class EnvironmentVariable
{
    public Guid EnvironmentId { get; set; }
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public bool IsSecret { get; set; }

    public ApiEnvironment Environment { get; set; } = null!;
}
