using ApiHub.Api.Modules.Realtime.DTOs;

namespace ApiHub.Api.Modules.Realtime.Services;

public sealed class WorkspacePresenceService
{
    private readonly object _lock = new();

    private readonly Dictionary<string, ConnectionInfo> _connections = new();
    private readonly Dictionary<Guid, Dictionary<string, WorkspaceUserPresence>> _users = new();
    private readonly Dictionary<Guid, Dictionary<string, HashSet<string>>> _userConnections = new();

    private sealed class ConnectionInfo(string userId, WorkspaceUserPresence user)
    {
        public string UserId { get; } = userId;
        public WorkspaceUserPresence User { get; } = user;
        public HashSet<Guid> WorkspaceIds { get; } = [];
    }

    // Returns true only when this user becomes online for the first time in the workspace.
    public bool Connect(
        string connectionId,
        Guid workspaceId,
        WorkspaceUserPresence user)
    {
        lock (_lock)
        {
            if (!_connections.TryGetValue(connectionId, out var connection))
            {
                connection = new ConnectionInfo(user.UserId, user);
                _connections[connectionId] = connection;
            }

            if (connection.UserId != user.UserId)
                throw new InvalidOperationException("Connection user mismatch.");

            if (!connection.WorkspaceIds.Add(workspaceId))
                return false;

            if (!_userConnections.TryGetValue(workspaceId, out var workspaceConnections))
            {
                workspaceConnections = new Dictionary<string, HashSet<string>>();
                _userConnections[workspaceId] = workspaceConnections;
            }

            if (!workspaceConnections.TryGetValue(user.UserId, out var userConnections))
            {
                userConnections = new HashSet<string>();
                workspaceConnections[user.UserId] = userConnections;
            }

            var becameOnline = userConnections.Count == 0;

            userConnections.Add(connectionId);

            if (becameOnline)
            {
                if (!_users.TryGetValue(workspaceId, out var workspaceUsers))
                {
                    workspaceUsers = new Dictionary<string, WorkspaceUserPresence>();
                    _users[workspaceId] = workspaceUsers;
                }

                workspaceUsers[user.UserId] = user;
            }

            return becameOnline;
        }
    }

    // Returns true only when the user loses their final connection to this workspace.
    public bool Disconnect(
        string connectionId,
        Guid workspaceId,
        string userId)
    {
        lock (_lock)
        {
            if (!_connections.TryGetValue(connectionId, out var connection))
                return false;

            if (connection.UserId != userId ||
                !connection.WorkspaceIds.Remove(workspaceId))
                return false;

            if (!_userConnections.TryGetValue(workspaceId, out var workspaceConnections) ||
                !workspaceConnections.TryGetValue(userId, out var userConnections))
                return false;

            userConnections.Remove(connectionId);

            if (connection.WorkspaceIds.Count == 0)
                _connections.Remove(connectionId);

            if (userConnections.Count > 0)
                return false;

            workspaceConnections.Remove(userId);

            if (workspaceConnections.Count == 0)
                _userConnections.Remove(workspaceId);

            if (_users.TryGetValue(workspaceId, out var workspaceUsers))
            {
                workspaceUsers.Remove(userId);

                if (workspaceUsers.Count == 0)
                    _users.Remove(workspaceId);
            }

            return true;
        }
    }

    // Removes all workspace memberships for a disconnected connection.
    // Returns only users who became fully offline as a result.
    public IReadOnlyList<WorkspacePresenceRemoval> DisconnectAll(string connectionId)
    {
        lock (_lock)
        {
            if (!_connections.Remove(connectionId, out var connection))
                return [];

            var removals = new List<WorkspacePresenceRemoval>();

            foreach (var workspaceId in connection.WorkspaceIds)
            {
                if (!_userConnections.TryGetValue(workspaceId, out var workspaceConnections) ||
                    !workspaceConnections.TryGetValue(connection.UserId, out var userConnections))
                    continue;

                userConnections.Remove(connectionId);

                if (userConnections.Count > 0)
                    continue;

                workspaceConnections.Remove(connection.UserId);

                if (workspaceConnections.Count == 0)
                    _userConnections.Remove(workspaceId);

                if (_users.TryGetValue(workspaceId, out var workspaceUsers))
                {
                    workspaceUsers.Remove(connection.UserId);

                    if (workspaceUsers.Count == 0)
                        _users.Remove(workspaceId);
                }

                removals.Add(new WorkspacePresenceRemoval(workspaceId, connection.User));
            }

            return removals;
        }
    }

    public IReadOnlyCollection<WorkspaceUserPresence> GetOnlineUsers(Guid workspaceId)
    {
        lock (_lock)
        {
            if (!_users.TryGetValue(workspaceId, out var users))
                return [];

            return users.Values.ToArray();
        }
    }
}
