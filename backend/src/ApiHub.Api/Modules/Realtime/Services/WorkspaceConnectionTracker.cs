using System.Collections.Concurrent;

namespace ApiHub.Api.Modules.Realtime.Services;

public sealed class WorkspaceConnectionTracker
{
    private readonly ConcurrentDictionary<
        string,
        ConcurrentDictionary<Guid, byte>> _connections = new();

    public bool AddWorkspace(string connectionId, Guid workspaceId)
    {
        var workspaces = _connections.GetOrAdd(
            connectionId,
            _ => new ConcurrentDictionary<Guid, byte>());

        return workspaces.TryAdd(workspaceId, 0);
    }

    public bool RemoveWorkspace(string connectionId, Guid workspaceId)
    {
        if (!_connections.TryGetValue(connectionId, out var workspaces))
            return false;

        var removed = workspaces.TryRemove(workspaceId, out _);

        if (workspaces.IsEmpty)
            _connections.TryRemove(connectionId, out _);

        return removed;
    }

    public IReadOnlyCollection<Guid> GetWorkspaces(string connectionId)
    {
        if (!_connections.TryGetValue(connectionId, out var workspaces))
            return Array.Empty<Guid>();

        return workspaces.Keys.ToArray();
    }

    public void RemoveConnection(string connectionId)
    {
        _connections.TryRemove(connectionId, out _);
    }
}
