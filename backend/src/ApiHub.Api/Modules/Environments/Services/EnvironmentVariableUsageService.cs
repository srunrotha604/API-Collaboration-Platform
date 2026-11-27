using System.Text.RegularExpressions;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentVariableUsageService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService)
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled
    );

    public async Task<EnvironmentVariableUsageResponse> GetUsageAsync(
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
            .Select(x => new { x.Key, x.IsSecret })
            .ToListAsync(cancellationToken);

        var requests = await dbContext.ApiRequests
            .AsNoTracking()
            .Where(x => x.Collection.WorkspaceId == workspaceId)
            .Select(x => new
            {
                x.Id,
                x.Url,
                x.HeadersJson,
                x.QueryParamsJson,
                x.Body,
                x.FormDataJson
            })
            .ToListAsync(cancellationToken);

        var usage = new Dictionary<string, HashSet<Guid>>(StringComparer.Ordinal);

        foreach (var variable in variables)
            usage[variable.Key] = new HashSet<Guid>();

        foreach (var request in requests)
        {
            var components = new[]
            {
                request.Url,
                request.HeadersJson,
                request.QueryParamsJson,
                request.Body,
                request.FormDataJson
            };

            foreach (var component in components)
            {
                if (string.IsNullOrEmpty(component))
                    continue;

                foreach (Match match in VariablePattern.Matches(component))
                {
                    var key = match.Groups[1].Value;

                    if (usage.TryGetValue(key, out var requestIds))
                        requestIds.Add(request.Id);
                }
            }
        }

        var items = variables
            .Select(variable =>
            {
                var requestIds = usage[variable.Key];
                return new EnvironmentVariableUsageItem(
                    variable.Key,
                    variable.IsSecret,
                    requestIds.Count,
                    requestIds.ToList(),
                    requestIds.Count > 0
                );
            })
            .OrderBy(x => x.Key)
            .ToList();

        var usedCount = items.Count(x => x.IsUsed);

        return new EnvironmentVariableUsageResponse(
            environmentId,
            items.Count,
            usedCount,
            items.Count - usedCount,
            items
        );
    }
}
