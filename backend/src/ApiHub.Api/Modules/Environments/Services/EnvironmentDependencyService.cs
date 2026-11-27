using System.Text.RegularExpressions;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentDependencyService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService)
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled
    );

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

        // Secret values are stored encrypted — scanning them yields no matches,
        // which is the correct behaviour (we cannot inspect protected values).
        var variables = await dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId && !x.IsSecret)
            .Select(x => new { x.Key, x.Value })
            .ToListAsync(cancellationToken);

        var allKeys = await dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId)
            .Select(x => x.Key)
            .ToListAsync(cancellationToken);

        var keys = allKeys.ToHashSet(StringComparer.Ordinal);

        var dependencies = keys.ToDictionary(
            k => k,
            _ => new HashSet<string>(StringComparer.Ordinal),
            StringComparer.Ordinal
        );

        foreach (var variable in variables)
        {
            var references = VariablePattern
                .Matches(variable.Value)
                .Select(match => match.Groups[1].Value)
                .Where(key => keys.Contains(key));

            foreach (var dep in references)
                dependencies[variable.Key].Add(dep);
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
