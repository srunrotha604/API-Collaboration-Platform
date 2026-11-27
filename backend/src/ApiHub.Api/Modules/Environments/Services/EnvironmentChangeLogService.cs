using System.Text;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.Constants;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Models;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentChangeLogService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService)
{
    // Adds a log entry to the DbContext without saving.
    // The caller is responsible for calling SaveChangesAsync so that
    // the operation and its audit record commit in the same transaction.
    public void Queue(
        Guid environmentId,
        string userId,
        string action,
        string? variableKey = null)
    {
        dbContext.EnvironmentChangeLogs.Add(new EnvironmentChangeLog
        {
            EnvironmentId = environmentId,
            UserId = userId,
            Action = action,
            VariableKey = variableKey
        });
    }

    public async Task<EnvironmentChangeHistoryResponse> GetHistoryAsync(
        Guid workspaceId,
        Guid environmentId,
        int page = 1,
        int pageSize = 20,
        EnvironmentChangeHistoryFilter? filter = null,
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
                cancellationToken);

        if (!environmentExists)
            throw new KeyNotFoundException("Environment not found.");

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        filter ??= new EnvironmentChangeHistoryFilter();

        if (filter.From.HasValue &&
            filter.To.HasValue &&
            filter.From.Value.Date > filter.To.Value.Date)
        {
            throw new ArgumentException("'From' must not be later than 'To'.");
        }

        var query = EnvironmentChangeHistoryQueryBuilder.Apply(
            dbContext.EnvironmentChangeLogs
                .AsNoTracking()
                .Where(x => x.EnvironmentId == environmentId),
            filter);

        var totalCount = await query.CountAsync(cancellationToken);

        var records = await query
            .OrderByDescending(x => x.CreatedAt)
            .ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new
            {
                x.Id,
                x.UserId,
                x.User.DisplayName,
                Email = x.User.Email,
                x.Action,
                x.VariableKey,
                x.CreatedAt
            })
            .ToListAsync(cancellationToken);

        var items = records.Select(x =>
        {
            var metadata = EnvironmentChangeActionMetadataProvider.Get(x.Action);
            return new EnvironmentChangeHistoryItem(
                x.Id,
                x.UserId,
                string.IsNullOrWhiteSpace(x.DisplayName) ? "Unknown user" : x.DisplayName,
                x.Email,
                x.Action,
                metadata?.DisplayName ?? x.Action,
                metadata?.Category ?? "Other",
                x.VariableKey,
                x.CreatedAt);
        }).ToList();

        return new EnvironmentChangeHistoryResponse(
            environmentId,
            page,
            pageSize,
            totalCount,
            (int)Math.Ceiling(totalCount / (double)pageSize),
            items);
    }

    public async Task<byte[]> ExportHistoryCsvAsync(
        Guid workspaceId,
        Guid environmentId,
        EnvironmentChangeHistoryFilter? filter = null,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId;

        if (string.IsNullOrWhiteSpace(userId) ||
            !await authorizationService.CanViewAsync(workspaceId, userId))
        {
            throw new UnauthorizedAccessException(
                "You are not allowed to view this environment.");
        }

        var environmentExists = await dbContext.WorkspaceEnvironments
            .AnyAsync(
                x => x.Id == environmentId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        if (!environmentExists)
            throw new KeyNotFoundException("Environment not found.");

        filter ??= new EnvironmentChangeHistoryFilter();

        if (filter.From.HasValue &&
            filter.To.HasValue &&
            filter.From.Value.Date > filter.To.Value.Date)
        {
            throw new ArgumentException("'From' must not be later than 'To'.");
        }

        var query = EnvironmentChangeHistoryQueryBuilder.Apply(
            dbContext.EnvironmentChangeLogs
                .AsNoTracking()
                .Where(x => x.EnvironmentId == environmentId),
            filter);

        var records = await query
            .OrderByDescending(x => x.CreatedAt)
            .Take(10_001)
            .Select(x => new
            {
                x.Id,
                x.UserId,
                x.User.DisplayName,
                Email = x.User.Email,
                x.Action,
                x.VariableKey,
                x.CreatedAt
            })
            .ToListAsync(cancellationToken);

        if (records.Count > 10_000)
            throw new InvalidOperationException(
                "Export exceeds the 10,000-record limit. Narrow your filters.");

        static string EscapeCsv(string? value)
        {
            var safe = value ?? string.Empty;

            // Neutralise spreadsheet formula injection: prefix cells that start
            // with =, +, -, or @ with a tab so formulas are not executed.
            if (safe.Length > 0 && "=+-@".Contains(safe[0]))
                safe = "\t" + safe;

            return "\"" + safe.Replace("\"", "\"\"") + "\"";
        }

        var csv = new StringBuilder();
        csv.AppendLine("Id,UserId,DisplayName,Email,Action,VariableKey,CreatedAt");

        foreach (var record in records)
        {
            csv.AppendLine(string.Join(",",
                EscapeCsv(record.Id.ToString()),
                EscapeCsv(record.UserId),
                EscapeCsv(string.IsNullOrWhiteSpace(record.DisplayName) ? "Unknown user" : record.DisplayName),
                EscapeCsv(record.Email),
                EscapeCsv(record.Action),
                EscapeCsv(record.VariableKey),
                EscapeCsv(record.CreatedAt.ToString("O"))));
        }

        return new UTF8Encoding(true).GetBytes(csv.ToString());
    }

    public async Task<EnvironmentChangeHistoryJsonExport> ExportHistoryJsonAsync(
        Guid workspaceId,
        Guid environmentId,
        EnvironmentChangeHistoryFilter? filter = null,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId;

        if (string.IsNullOrWhiteSpace(userId) ||
            !await authorizationService.CanViewAsync(workspaceId, userId))
        {
            throw new UnauthorizedAccessException(
                "You are not allowed to view this environment.");
        }

        var environmentExists = await dbContext.WorkspaceEnvironments
            .AnyAsync(
                x => x.Id == environmentId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        if (!environmentExists)
            throw new KeyNotFoundException("Environment not found.");

        filter ??= new EnvironmentChangeHistoryFilter();

        if (filter.From.HasValue &&
            filter.To.HasValue &&
            filter.From.Value.Date > filter.To.Value.Date)
        {
            throw new ArgumentException("'From' must not be later than 'To'.");
        }

        var query = EnvironmentChangeHistoryQueryBuilder.Apply(
            dbContext.EnvironmentChangeLogs
                .AsNoTracking()
                .Where(x => x.EnvironmentId == environmentId),
            filter);

        var rawRecords = await query
            .OrderByDescending(x => x.CreatedAt)
            .Take(10_001)
            .Select(x => new
            {
                x.Id,
                x.UserId,
                x.User.DisplayName,
                Email = x.User.Email,
                x.Action,
                x.VariableKey,
                x.CreatedAt
            })
            .ToListAsync(cancellationToken);

        if (rawRecords.Count > 10_000)
            throw new InvalidOperationException(
                "Export exceeds the 10,000-record limit. Narrow your filters.");

        var records = rawRecords.Select(x =>
        {
            var metadata = EnvironmentChangeActionMetadataProvider.Get(x.Action);
            return new EnvironmentChangeHistoryItem(
                x.Id,
                x.UserId,
                string.IsNullOrWhiteSpace(x.DisplayName) ? "Unknown user" : x.DisplayName,
                x.Email,
                x.Action,
                metadata?.DisplayName ?? x.Action,
                metadata?.Category ?? "Other",
                x.VariableKey,
                x.CreatedAt);
        }).ToList();

        return new EnvironmentChangeHistoryJsonExport(
            environmentId,
            DateTime.UtcNow,
            records.Count,
            records);
    }
}
