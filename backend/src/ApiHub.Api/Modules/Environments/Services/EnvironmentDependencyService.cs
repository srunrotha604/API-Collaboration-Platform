using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentDependencyService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService,
    EnvironmentDependencyScanner dependencyScanner)
{
    public async Task<EnvironmentDependencyResponse> GetDependenciesAsync(
        Guid workspaceId,
        Guid environmentId,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var environmentExists = await dbContext.WorkspaceEnvironments
            .AnyAsync(
                x => x.Id == environmentId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken
            );

        if (!environmentExists)
            throw new KeyNotFoundException("Environment not found.");

        var variables = await dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId)
            .ToListAsync(cancellationToken);

        var keys = variables
            .Select(x => x.Key)
            .ToHashSet(StringComparer.Ordinal);

        // Scanner decrypts secrets in memory so their {{key}} references are
        // found correctly. Decrypted values are never returned to callers.
        var scanned = dependencyScanner.Scan(variables);

        var dependencies = keys.ToDictionary(
            k => k,
            _ => new HashSet<string>(StringComparer.Ordinal),
            StringComparer.Ordinal
        );

        foreach (var (key, refs) in scanned)
        {
            foreach (var dep in refs.Where(keys.Contains))
                dependencies[key].Add(dep);
        }

        var usedBy = keys.ToDictionary(
            k => k,
            _ => new HashSet<string>(StringComparer.Ordinal),
            StringComparer.Ordinal
        );

        foreach (var (key, refs) in dependencies)
        {
            foreach (var dep in refs)
                usedBy[dep].Add(key);
        }

        var circularDependencies = FindCircularDependencies(dependencies);

        var items = dependencies
            .OrderBy(x => x.Key)
            .Select(x => new EnvironmentVariableDependency(
                x.Key,
                x.Value.OrderBy(k => k).ToList(),
                usedBy[x.Key].OrderBy(k => k).ToList()
            ))
            .ToList();

        return new EnvironmentDependencyResponse(
            environmentId,
            items.Count,
            items.Count(x => x.DependsOn.Count > 0),
            circularDependencies,
            items
        );
    }

    private static IReadOnlyList<string> FindCircularDependencies(
        Dictionary<string, HashSet<string>> dependencies)
    {
        var state = new Dictionary<string, int>(StringComparer.Ordinal);
        var stack = new List<string>();
        var cycles = new HashSet<string>(StringComparer.Ordinal);

        void Visit(string key)
        {
            state[key] = 1;
            stack.Add(key);

            foreach (var dependency in dependencies[key])
            {
                if (!state.TryGetValue(dependency, out var dependencyState))
                {
                    Visit(dependency);
                }
                else if (dependencyState == 1)
                {
                    var start = stack.IndexOf(dependency);

                    if (start >= 0)
                    {
                        var cycle = stack
                            .Skip(start)
                            .OrderBy(x => x, StringComparer.Ordinal);

                        cycles.Add(string.Join(" -> ", cycle));
                    }
                }
            }

            stack.RemoveAt(stack.Count - 1);
            state[key] = 2;
        }

        foreach (var key in dependencies.Keys)
        {
            if (!state.ContainsKey(key))
                Visit(key);
        }

        return cycles.OrderBy(x => x, StringComparer.Ordinal).ToList();
    }
}
