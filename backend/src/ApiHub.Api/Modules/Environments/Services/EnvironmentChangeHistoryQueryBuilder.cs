using ApiHub.Api.Modules.Environments.Constants;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Models;

namespace ApiHub.Api.Modules.Environments.Services;

public static class EnvironmentChangeHistoryQueryBuilder
{
    private static readonly HashSet<string> AllowedActions =
        new(EnvironmentChangeActions.All, StringComparer.Ordinal);

    public static IQueryable<EnvironmentChangeLog> Apply(
        IQueryable<EnvironmentChangeLog> query,
        EnvironmentChangeHistoryFilter filter)
    {
        if (filter.Actions is { Count: > 0 })
        {
            var actions = filter.Actions
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .Select(x => x.Trim())
                .Distinct()
                .ToArray();

            var invalidActions = actions
                .Where(x => !AllowedActions.Contains(x))
                .ToArray();

            if (invalidActions.Length > 0)
                throw new ArgumentException(
                    $"Unsupported history action: {string.Join(", ", invalidActions)}");

            if (actions.Length > 0)
                query = query.Where(x => actions.Contains(x.Action));
        }

        if (!string.IsNullOrWhiteSpace(filter.VariableKey))
        {
            var key = filter.VariableKey.Trim();
            query = query.Where(x => x.VariableKey == key);
        }

        if (!string.IsNullOrWhiteSpace(filter.UserId))
        {
            var userId = filter.UserId.Trim();
            query = query.Where(x => x.UserId == userId);
        }

        if (!string.IsNullOrWhiteSpace(filter.ActorName))
        {
            var actorName = filter.ActorName.Trim();
            query = query.Where(x => x.User.DisplayName.Contains(actorName));
        }

        if (filter.From.HasValue)
        {
            var fromUtc = DateTime.SpecifyKind(filter.From.Value.Date, DateTimeKind.Utc);
            query = query.Where(x => x.CreatedAt >= fromUtc);
        }

        if (filter.To.HasValue)
        {
            var toExclusiveUtc = DateTime.SpecifyKind(
                filter.To.Value.Date.AddDays(1), DateTimeKind.Utc);
            query = query.Where(x => x.CreatedAt < toExclusiveUtc);
        }

        return query;
    }
}
