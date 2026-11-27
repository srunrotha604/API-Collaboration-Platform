using System.Text.RegularExpressions;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Models;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentImportExportService
{
    private static readonly Regex KeyPattern = new(
        @"^[A-Za-z_][A-Za-z0-9_]*$",
        RegexOptions.Compiled);

    private readonly AppDbContext _db;
    private readonly WorkspaceAuthorizationService _authorization;
    private readonly ICurrentUserService _currentUser;
    private readonly IDataProtector _protector;

    public EnvironmentImportExportService(
        AppDbContext db,
        WorkspaceAuthorizationService authorization,
        ICurrentUserService currentUser,
        IDataProtectionProvider dataProtectionProvider)
    {
        _db = db;
        _authorization = authorization;
        _currentUser = currentUser;
        _protector = dataProtectionProvider.CreateProtector(
            "ApiHub.EnvironmentVariables.v1");
    }

    public async Task<EnvironmentExportResponse> ExportAsync(
        Guid workspaceId,
        Guid environmentId,
        bool includeSecretValues,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedAccessException();

        // Exporting plaintext secret values requires Owner/Admin; members can
        // export non-secret values only.
        var canExport = includeSecretValues
            ? await _authorization.CanManageMembersAsync(workspaceId, userId)
            : await _authorization.CanViewAsync(workspaceId, userId);

        if (!canExport)
            throw new UnauthorizedAccessException();

        var environment = await _db.WorkspaceEnvironments
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == environmentId && x.WorkspaceId == workspaceId,
                cancellationToken)
            ?? throw new KeyNotFoundException("Environment not found.");

        var variables = await _db.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId)
            .OrderBy(x => x.Key)
            .ToListAsync(cancellationToken);

        var exportedVariables = variables.Select(variable =>
        {
            string? value = variable.IsSecret
                ? (includeSecretValues ? _protector.Unprotect(variable.Value) : null)
                : variable.Value;

            return new EnvironmentExportVariable(variable.Key, value, variable.IsSecret);
        }).ToList();

        return new EnvironmentExportResponse(
            environment.Name,
            environment.Description,
            DateTime.UtcNow,
            exportedVariables);
    }

    public async Task<EnvironmentImportResponse> ImportAsync(
        Guid workspaceId,
        EnvironmentImportRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = _currentUser.UserId
            ?? throw new UnauthorizedAccessException();

        if (!await _authorization.CanManageMembersAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var name = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
            throw new ArgumentException("Invalid environment name.");

        if (request.Variables is null)
            throw new ArgumentException("Variables are required.");

        var nameExists = await _db.WorkspaceEnvironments.AnyAsync(
            x => x.WorkspaceId == workspaceId && x.Name == name,
            cancellationToken);

        if (nameExists)
            throw new InvalidOperationException(
                "An environment with this name already exists.");

        var environment = new Models.Environment
        {
            WorkspaceId = workspaceId,
            Name = name,
            Description = request.Description,
            CreatedByUserId = userId
        };

        var seenKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var item in request.Variables)
        {
            var key = item.Key?.Trim();

            if (string.IsNullOrWhiteSpace(key) ||
                key.Length > 150 ||
                !KeyPattern.IsMatch(key))
            {
                throw new ArgumentException("An imported variable has an invalid key.");
            }

            if (!seenKeys.Add(key))
                throw new ArgumentException($"Duplicate variable key '{key}'.");

            if (item.Value is null)
            {
                throw new ArgumentException(item.IsSecret
                    ? $"Secret variable '{key}' must be supplied when importing."
                    : $"Variable '{key}' must have a value.");
            }

            var storedValue = item.IsSecret
                ? _protector.Protect(item.Value)
                : item.Value;

            environment.Variables.Add(new EnvironmentVariable
            {
                Key = key,
                Value = storedValue,
                IsSecret = item.IsSecret
            });
        }

        _db.WorkspaceEnvironments.Add(environment);

        await _db.SaveChangesAsync(cancellationToken);

        return new EnvironmentImportResponse(
            environment.Id,
            environment.Variables.Count,
            UpdatedCount: 0,
            SkippedCount: 0);
    }
}
