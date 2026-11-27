using System.Text.RegularExpressions;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Models;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentVariableService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService,
    IDataProtectionProvider dataProtectionProvider,
    EnvironmentVariableReferenceScanner referenceScanner)
{
    private readonly IDataProtector _protector =
        dataProtectionProvider.CreateProtector(
            "ApiHub.EnvironmentVariables.v1");

    public async Task<List<EnvironmentVariableResponse>> GetAllAsync(
        Guid workspaceId,
        Guid environmentId,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canView = await authorizationService
            .CanViewAsync(workspaceId, userId);

        if (!canView)
            throw new UnauthorizedAccessException();

        await EnsureEnvironmentExistsAsync(
            workspaceId, environmentId, cancellationToken);

        var variables = await dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId)
            .OrderBy(x => x.Key)
            .ToListAsync(cancellationToken);

        return variables.Select(MapToResponse).ToList();
    }

    public async Task<EnvironmentVariableResponse> CreateAsync(
        Guid workspaceId,
        Guid environmentId,
        CreateEnvironmentVariableRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canManage = await authorizationService
            .CanManageMembersAsync(workspaceId, userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        await EnsureEnvironmentExistsAsync(
            workspaceId, environmentId, cancellationToken);

        var key = NormalizeKey(request.Key);

        var exists = await dbContext.WorkspaceEnvironmentVariables.AnyAsync(
            x => x.EnvironmentId == environmentId &&
                 x.Key == key,
            cancellationToken);

        if (exists)
            throw new InvalidOperationException(
                "A variable with this key already exists.");

        var variable = new EnvironmentVariable
        {
            EnvironmentId = environmentId,
            Key = key,
            Value = ProtectValue(request.Value, request.IsSecret),
            IsSecret = request.IsSecret
        };

        dbContext.WorkspaceEnvironmentVariables.Add(variable);

        await dbContext.SaveChangesAsync(cancellationToken);

        return MapToResponse(variable);
    }

    public async Task<EnvironmentVariableResponse?> UpdateAsync(
        Guid workspaceId,
        Guid environmentId,
        Guid variableId,
        UpdateEnvironmentVariableRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canManage = await authorizationService
            .CanManageMembersAsync(workspaceId, userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        await EnsureEnvironmentExistsAsync(
            workspaceId, environmentId, cancellationToken);

        var variable = await dbContext.WorkspaceEnvironmentVariables
            .FirstOrDefaultAsync(
                x => x.Id == variableId &&
                     x.EnvironmentId == environmentId,
                cancellationToken);

        if (variable is null)
            return null;

        var key = NormalizeKey(request.Key);

        var duplicate = await dbContext.WorkspaceEnvironmentVariables.AnyAsync(
            x => x.EnvironmentId == environmentId &&
                 x.Id != variableId &&
                 x.Key == key,
            cancellationToken);

        if (duplicate)
            throw new InvalidOperationException(
                "A variable with this key already exists.");

        variable.Key = key;
        variable.Value = ProtectValue(request.Value, request.IsSecret);
        variable.IsSecret = request.IsSecret;
        variable.UpdatedAt = DateTime.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        return MapToResponse(variable);
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid environmentId,
        Guid variableId,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canManage = await authorizationService
            .CanManageMembersAsync(workspaceId, userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        await EnsureEnvironmentExistsAsync(
            workspaceId, environmentId, cancellationToken);

        var variable = await dbContext.WorkspaceEnvironmentVariables
            .FirstOrDefaultAsync(
                x => x.Id == variableId &&
                     x.EnvironmentId == environmentId,
                cancellationToken);

        if (variable is null)
            return false;

        dbContext.WorkspaceEnvironmentVariables.Remove(variable);

        await dbContext.SaveChangesAsync(cancellationToken);

        return true;
    }

    public async Task<EnvironmentVariablePagedResponse> SearchAsync(
        Guid workspaceId,
        Guid environmentId,
        EnvironmentVariableQuery query,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        await EnsureEnvironmentExistsAsync(workspaceId, environmentId, cancellationToken);

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var variablesQuery = dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim();
            variablesQuery = variablesQuery.Where(x => x.Key.Contains(search));
        }

        if (query.IsSecret.HasValue)
            variablesQuery = variablesQuery.Where(x => x.IsSecret == query.IsSecret.Value);

        var totalCount = await variablesQuery.CountAsync(cancellationToken);

        var variables = await variablesQuery
            .OrderBy(x => x.Key)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = variables.Select(MapToResponse).ToList();

        return new EnvironmentVariablePagedResponse(
            items,
            page,
            pageSize,
            totalCount,
            (int)Math.Ceiling(totalCount / (double)pageSize));
    }

    public async Task<BulkUpdateEnvironmentVariablesResponse> BulkUpdateAsync(
        Guid workspaceId,
        Guid environmentId,
        BulkUpdateEnvironmentVariablesRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        if (!await authorizationService.CanManageMembersAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        await EnsureEnvironmentExistsAsync(workspaceId, environmentId, cancellationToken);

        if (request.Variables is null || request.Variables.Count == 0)
            throw new ArgumentException("At least one variable is required.");

        if (request.Variables.Count > 500)
            throw new ArgumentException("A maximum of 500 variables is allowed.");

        var normalizedVariables =
            new Dictionary<string, BulkUpdateEnvironmentVariableItem>(
                StringComparer.OrdinalIgnoreCase);

        foreach (var item in request.Variables)
        {
            var key = NormalizeKey(item.Key);

            if (item.Value is null)
                throw new ArgumentException($"Variable '{key}' must have a value.");

            if (!normalizedVariables.TryAdd(key, item with { Key = key }))
                throw new ArgumentException($"Duplicate variable key '{key}'.");
        }

        var existingVariables = await dbContext.WorkspaceEnvironmentVariables
            .Where(x => x.EnvironmentId == environmentId)
            .ToListAsync(cancellationToken);

        var existingByKey = existingVariables.ToDictionary(
            x => x.Key,
            StringComparer.OrdinalIgnoreCase);

        var createdCount = 0;
        var updatedCount = 0;

        foreach (var item in normalizedVariables.Values)
        {
            var storedValue = ProtectValue(item.Value, item.IsSecret);

            if (existingByKey.TryGetValue(item.Key, out var existing))
            {
                existing.Value = storedValue;
                existing.IsSecret = item.IsSecret;
                existing.UpdatedAt = DateTime.UtcNow;
                updatedCount++;
            }
            else
            {
                dbContext.WorkspaceEnvironmentVariables.Add(new EnvironmentVariable
                {
                    EnvironmentId = environmentId,
                    Key = item.Key,
                    Value = storedValue,
                    IsSecret = item.IsSecret
                });
                createdCount++;
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);

        return new BulkUpdateEnvironmentVariablesResponse(
            createdCount,
            updatedCount,
            createdCount + updatedCount);
    }

    public async Task<RenameEnvironmentVariableResponse> RenameAsync(
        Guid workspaceId,
        Guid environmentId,
        Guid variableId,
        RenameEnvironmentVariableRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        if (!await authorizationService.CanManageMembersAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var newKey = NormalizeKey(request.NewKey ?? string.Empty);

        await EnsureEnvironmentExistsAsync(workspaceId, environmentId, cancellationToken);

        var variable = await dbContext.WorkspaceEnvironmentVariables
            .FirstOrDefaultAsync(
                x => x.Id == variableId &&
                     x.EnvironmentId == environmentId,
                cancellationToken
            ) ?? throw new KeyNotFoundException("Variable not found.");

        var oldKey = variable.Key;

        var duplicateExists = await dbContext.WorkspaceEnvironmentVariables
            .AnyAsync(
                x => x.EnvironmentId == environmentId &&
                     x.Id != variableId &&
                     x.Key == newKey,
                cancellationToken
            );

        if (duplicateExists)
            throw new InvalidOperationException(
                "A variable with this key already exists.");

        var references = new List<EnvironmentVariableReference>();

        if (!string.Equals(oldKey, newKey, StringComparison.Ordinal))
        {
            var requests = await dbContext.ApiRequests
                .AsNoTracking()
                .Where(x => x.Collection.WorkspaceId == workspaceId)
                .Select(x => new
                {
                    x.Id,
                    x.Name,
                    x.Url,
                    x.HeadersJson,
                    x.QueryParamsJson,
                    x.Body,
                    x.FormDataJson
                })
                .ToListAsync(cancellationToken);

            foreach (var apiRequest in requests)
            {
                var components = new[]
                {
                    ("URL", apiRequest.Url),
                    ("Headers", apiRequest.HeadersJson),
                    ("QueryParams", apiRequest.QueryParamsJson),
                    ("Body", apiRequest.Body),
                    ("FormData", apiRequest.FormDataJson)
                };

                foreach (var (component, value) in components)
                {
                    if (referenceScanner.ContainsReference(value, oldKey))
                    {
                        references.Add(new EnvironmentVariableReference(
                            apiRequest.Id,
                            apiRequest.Name,
                            component,
                            oldKey
                        ));
                    }
                }
            }
        }

        variable.Key = newKey;
        variable.UpdatedAt = DateTime.UtcNow;

        await dbContext.SaveChangesAsync(cancellationToken);

        return new RenameEnvironmentVariableResponse(
            variable.Id,
            oldKey,
            newKey,
            references.Select(x => x.RequestId).Distinct().Count(),
            references
        );
    }

    public async Task<BulkDeleteEnvironmentVariablesResponse> BulkDeleteAsync(
        Guid workspaceId,
        Guid environmentId,
        BulkDeleteEnvironmentVariablesRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        if (!await authorizationService.CanManageMembersAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        await EnsureEnvironmentExistsAsync(workspaceId, environmentId, cancellationToken);

        if (request.VariableIds is null || request.VariableIds.Count == 0)
            throw new ArgumentException("At least one variable ID is required.");

        if (request.VariableIds.Count > 500)
            throw new ArgumentException("A maximum of 500 variables can be deleted.");

        var variableIds = request.VariableIds.Distinct().ToArray();

        var deletedCount = await dbContext.WorkspaceEnvironmentVariables
            .Where(x =>
                x.EnvironmentId == environmentId &&
                variableIds.Contains(x.Id))
            .ExecuteDeleteAsync(cancellationToken);

        return new BulkDeleteEnvironmentVariablesResponse(deletedCount);
    }

    private async Task EnsureEnvironmentExistsAsync(
        Guid workspaceId,
        Guid environmentId,
        CancellationToken cancellationToken)
    {
        var exists = await dbContext.WorkspaceEnvironments.AnyAsync(
            x => x.Id == environmentId &&
                 x.WorkspaceId == workspaceId,
            cancellationToken);

        if (!exists)
            throw new KeyNotFoundException("Environment not found.");
    }

    private static string NormalizeKey(string key)
    {
        var normalized = key.Trim();

        if (normalized.Length is 0 or > 150)
            throw new ArgumentException("Invalid variable key length.");

        if (!Regex.IsMatch(
                normalized,
                @"^[A-Za-z_][A-Za-z0-9_]*$"))
        {
            throw new ArgumentException(
                "Variable keys must start with a letter or underscore " +
                "and contain only letters, numbers, and underscores.");
        }

        return normalized;
    }

    private const int MaxValueLength = 10_000;

    private string ProtectValue(string value, bool isSecret)
    {
        if (value is null)
            throw new ArgumentException("Variable value is required.");

        if (value.Length > MaxValueLength)
            throw new ArgumentException(
                $"Variable value cannot exceed {MaxValueLength} characters.");

        return isSecret
            ? _protector.Protect(value)
            : value;
    }

    private static EnvironmentVariableResponse MapToResponse(
        EnvironmentVariable variable)
    {
        return new EnvironmentVariableResponse(
            variable.Id,
            variable.EnvironmentId,
            variable.Key,
            variable.IsSecret ? null : variable.Value,
            variable.IsSecret,
            !string.IsNullOrEmpty(variable.Value),
            variable.CreatedAt,
            variable.UpdatedAt);
    }
}
