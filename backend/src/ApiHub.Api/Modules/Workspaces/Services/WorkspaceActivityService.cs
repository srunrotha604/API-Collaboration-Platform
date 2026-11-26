using ApiHub.Api.Modules.Workspaces.Models;

namespace ApiHub.Api.Modules.Workspaces.Services;

public sealed class WorkspaceActivityService
{
    private readonly object _lock = new();

    private readonly Dictionary<string, HashSet<ActivityKey>> _connectionActivities = new();
    private readonly Dictionary<ActivityKey, ActivityInfo> _activities = new();

    private readonly record struct ActivityKey(
        Guid WorkspaceId,
        Guid ApiRequestId,
        string UserId,
        string Activity
    );

    private sealed class ActivityInfo(string displayName)
    {
        public string DisplayName { get; } = displayName;
        public HashSet<string> Connections { get; } = [];
    }

    // Returns true when this activity becomes visible for the first time.
    public bool Start(string connectionId, WorkspaceActivityEvent activity)
    {
        lock (_lock)
        {
            var key = new ActivityKey(
                activity.WorkspaceId,
                activity.ApiRequestId,
                activity.UserId,
                activity.Activity);

            if (!_connectionActivities.TryGetValue(connectionId, out var keys))
            {
                keys = [];
                _connectionActivities[connectionId] = keys;
            }

            if (!keys.Add(key))
                return false;

            if (!_activities.TryGetValue(key, out var info))
            {
                info = new ActivityInfo(activity.DisplayName);
                _activities[key] = info;
            }

            var becameActive = info.Connections.Count == 0;
            info.Connections.Add(connectionId);

            return becameActive;
        }
    }

    // Returns true when the final connection stops this activity.
    public bool Stop(
        string connectionId,
        Guid workspaceId,
        Guid apiRequestId,
        string userId,
        string activity)
    {
        lock (_lock)
        {
            var key = new ActivityKey(workspaceId, apiRequestId, userId, activity);

            if (!_connectionActivities.TryGetValue(connectionId, out var keys) ||
                !keys.Remove(key))
                return false;

            if (keys.Count == 0)
                _connectionActivities.Remove(connectionId);

            if (!_activities.TryGetValue(key, out var info))
                return false;

            info.Connections.Remove(connectionId);

            if (info.Connections.Count > 0)
                return false;

            _activities.Remove(key);
            return true;
        }
    }

    // Clears all transient activities belonging to a disconnected connection.
    public IReadOnlyCollection<WorkspaceActivityEvent> GetActiveActivities(
        Guid workspaceId)
    {
        lock (_lock)
        {
            return _activities
                .Where(x => x.Key.WorkspaceId == workspaceId)
                .Select(x => new WorkspaceActivityEvent(
                    x.Key.WorkspaceId,
                    x.Key.ApiRequestId,
                    x.Key.UserId,
                    x.Value.DisplayName,
                    x.Key.Activity))
                .ToArray();
        }
    }

    public IReadOnlyList<WorkspaceActivityRemoval> StopAll(string connectionId)
    {
        lock (_lock)
        {
            if (!_connectionActivities.Remove(connectionId, out var keys))
                return [];

            var removals = new List<WorkspaceActivityRemoval>();

            foreach (var key in keys)
            {
                if (!_activities.TryGetValue(key, out var info))
                    continue;

                info.Connections.Remove(connectionId);

                if (info.Connections.Count > 0)
                    continue;

                _activities.Remove(key);

                removals.Add(new WorkspaceActivityRemoval(
                    key.WorkspaceId,
                    key.ApiRequestId,
                    key.UserId,
                    info.DisplayName,
                    key.Activity));
            }

            return removals;
        }
    }
}
