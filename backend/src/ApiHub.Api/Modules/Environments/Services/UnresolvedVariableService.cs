using System.Text.RegularExpressions;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class UnresolvedVariableService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService)
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled
    );

    public async Task<UnresolvedVariableResponse> DetectAsync(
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

        var definedKeys = await dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId)
            .Select(x => x.Key)
            .ToListAsync(cancellationToken);

        var definedKeySet = definedKeys.ToHashSet(StringComparer.Ordinal);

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

        var unresolved = new Dictionary<string, HashSet<Guid>>(StringComparer.Ordinal);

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

                    if (definedKeySet.Contains(key))
                        continue;

                    if (!unresolved.TryGetValue(key, out var requestIds))
                    {
                        requestIds = new HashSet<Guid>();
                        unresolved[key] = requestIds;
                    }

                    requestIds.Add(request.Id);
                }
            }
        }

        var variables = unresolved
            .OrderBy(x => x.Key)
            .Select(x => new UnresolvedVariableReference(
                x.Key,
                x.Value.ToList()
            ))
            .ToList();

        return new UnresolvedVariableResponse(
            environmentId,
            variables.Count,
            variables.SelectMany(x => x.RequestIds).Distinct().Count(),
            variables
        );
    }
}
