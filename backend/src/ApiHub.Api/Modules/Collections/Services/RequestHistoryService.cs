using System.Text.Json;
using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Collections.DTOs;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class RequestHistoryService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
{
    public async Task<PagedResponse<RequestHistoryResponse>> ListAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        int page,
        int pageSize)
    {
        var isMember = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!isMember)
            throw new UnauthorizedAccessException();

        var requestExists = await db.ApiRequests.AnyAsync(x =>
            x.Id == requestId &&
            x.CollectionId == collectionId &&
            db.Collections.Any(c =>
                c.Id == collectionId &&
                c.WorkspaceId == workspaceId));

        if (!requestExists)
            throw new KeyNotFoundException("API request not found.");

        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.RequestHistories
            .Where(x => x.ApiRequestId == requestId);

        var totalCount = await query.CountAsync();

        var entities = await query
            .OrderByDescending(x => x.StartedAt)
            .ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        var items = entities.Select(MapToResponse).ToList();

        var totalPages = (int)Math.Ceiling(
            totalCount / (double)pageSize);

        return new PagedResponse<RequestHistoryResponse>(
            items,
            page,
            pageSize,
            totalCount,
            totalPages);
    }

    public async Task<RequestHistoryResponse?> GetByIdAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        Guid historyId,
        string userId)
    {
        var isMember = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!isMember)
            throw new UnauthorizedAccessException();

        var history = await db.RequestHistories
            .Where(x =>
                x.Id == historyId &&
                x.ApiRequestId == requestId &&
                db.ApiRequests.Any(r =>
                    r.Id == requestId &&
                    r.CollectionId == collectionId &&
                    db.Collections.Any(c =>
                        c.Id == collectionId &&
                        c.WorkspaceId == workspaceId)))
            .FirstOrDefaultAsync();

        return history is null ? null : MapToResponse(history);
    }

    public async Task<RequestHistoryStatisticsResponse> GetStatisticsAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        DateTime? from = null,
        DateTime? to = null)
    {
        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var requestExists = await db.ApiRequests.AnyAsync(x =>
            x.Id == requestId &&
            x.CollectionId == collectionId &&
            x.Collection.WorkspaceId == workspaceId);

        if (!requestExists)
            throw new KeyNotFoundException("API request not found.");

        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        var query = db.RequestHistories
            .AsNoTracking()
            .Where(x => x.ApiRequestId == requestId);

        if (from.HasValue)
            query = query.Where(x => x.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.StartedAt <= to.Value);

        var total = await query.LongCountAsync();

        if (total == 0)
        {
            return new RequestHistoryStatisticsResponse(
                0, 0, 0, 0, 0, null, null,
                new Dictionary<int, long>(),
                new Dictionary<string, long>());
        }

        var successful = await query
            .LongCountAsync(x => x.IsSuccessful);

        var failed = total - successful;

        var average = await query
            .AverageAsync(x => (double?)x.DurationMs) ?? 0;

        var fastest = await query.MinAsync(x => (long?)x.DurationMs);
        var slowest = await query.MaxAsync(x => (long?)x.DurationMs);

        var statusGroups = await query
            .Where(x => x.StatusCode.HasValue)
            .GroupBy(x => x.StatusCode!.Value)
            .Select(g => new
            {
                StatusCode = g.Key,
                Count = g.LongCount()
            })
            .ToListAsync();

        var methodGroups = await query
            .GroupBy(x => x.Method)
            .Select(g => new
            {
                Method = g.Key,
                Count = g.LongCount()
            })
            .ToListAsync();

        return new RequestHistoryStatisticsResponse(
            total,
            successful,
            failed,
            Math.Round(successful * 100.0 / total, 2),
            Math.Round(average, 2),
            fastest,
            slowest,
            statusGroups.ToDictionary(x => x.StatusCode, x => x.Count),
            methodGroups.ToDictionary(x => x.Method, x => x.Count)
        );
    }

    public async Task<List<RequestHistoryResponse>> ExportAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        SearchRequestHistoryRequest filters)
    {
        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var requestExists = await db.ApiRequests.AnyAsync(x =>
            x.Id == requestId &&
            x.CollectionId == collectionId &&
            x.Collection.WorkspaceId == workspaceId);

        if (!requestExists)
            throw new KeyNotFoundException("API request not found.");

        var query = db.RequestHistories
            .AsNoTracking()
            .Where(x => x.ApiRequestId == requestId);

        if (!string.IsNullOrWhiteSpace(filters.Search))
        {
            var search = filters.Search.Trim();

            query = query.Where(x =>
                x.Url.Contains(search) ||
                (x.ErrorMessage != null &&
                 x.ErrorMessage.Contains(search)));
        }

        if (!string.IsNullOrWhiteSpace(filters.Method))
        {
            var method = filters.Method.Trim().ToUpperInvariant();
            query = query.Where(x => x.Method == method);
        }

        if (filters.StatusCode.HasValue)
            query = query.Where(x => x.StatusCode == filters.StatusCode.Value);

        if (filters.IsSuccessful.HasValue)
            query = query.Where(x => x.IsSuccessful == filters.IsSuccessful.Value);

        if (filters.From.HasValue)
            query = query.Where(x => x.StartedAt >= filters.From.Value);

        if (filters.To.HasValue)
            query = query.Where(x => x.StartedAt <= filters.To.Value);

        return (await query
            .OrderByDescending(x => x.StartedAt)
            .ThenByDescending(x => x.Id)
            .Take(5000)
            .ToListAsync())
            .Select(MapToResponse)
            .ToList();
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        Guid historyId,
        string userId)
    {
        if (!await authorizationService.CanManageMembersAsync(
            workspaceId, userId))
            throw new UnauthorizedAccessException();

        var history = await db.RequestHistories
            .FirstOrDefaultAsync(x =>
                x.Id == historyId &&
                x.ApiRequestId == requestId &&
                db.ApiRequests.Any(r =>
                    r.Id == requestId &&
                    r.CollectionId == collectionId &&
                    db.Collections.Any(c =>
                        c.Id == collectionId &&
                        c.WorkspaceId == workspaceId)));

        if (history is null)
            return false;

        db.RequestHistories.Remove(history);
        await db.SaveChangesAsync();

        return true;
    }

    public async Task<int> DeleteAllForRequestAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId)
    {
        if (!await authorizationService.CanManageMembersAsync(
            workspaceId, userId))
            throw new UnauthorizedAccessException();

        var requestExists = await db.ApiRequests.AnyAsync(x =>
            x.Id == requestId &&
            x.CollectionId == collectionId &&
            x.Collection.WorkspaceId == workspaceId);

        if (!requestExists)
            throw new KeyNotFoundException("API request not found.");

        return await db.RequestHistories
            .Where(x => x.ApiRequestId == requestId)
            .ExecuteDeleteAsync();
    }

    public async Task<PagedResponse<RequestHistoryResponse>> SearchAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        SearchRequestHistoryRequest filters)
    {
        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var requestExists = await db.ApiRequests.AnyAsync(x =>
            x.Id == requestId &&
            x.CollectionId == collectionId &&
            x.Collection.WorkspaceId == workspaceId);

        if (!requestExists)
            throw new KeyNotFoundException("API request not found.");

        var page = Math.Max(1, filters.Page);
        var pageSize = Math.Clamp(filters.PageSize, 1, 100);

        var query = db.RequestHistories
            .AsNoTracking()
            .Where(x => x.ApiRequestId == requestId);

        if (!string.IsNullOrWhiteSpace(filters.Search))
        {
            var search = filters.Search.Trim();

            query = query.Where(x =>
                x.Url.Contains(search) ||
                (x.ErrorMessage != null &&
                 x.ErrorMessage.Contains(search)));
        }

        if (!string.IsNullOrWhiteSpace(filters.Method))
        {
            var method = filters.Method.Trim().ToUpperInvariant();

            query = query.Where(x => x.Method == method);
        }

        if (filters.StatusCode.HasValue)
        {
            query = query.Where(x =>
                x.StatusCode == filters.StatusCode.Value);
        }

        if (filters.IsSuccessful.HasValue)
        {
            query = query.Where(x =>
                x.IsSuccessful == filters.IsSuccessful.Value);
        }

        if (filters.From.HasValue)
        {
            var from = filters.From.Value;

            query = query.Where(x => x.StartedAt >= from);
        }

        if (filters.To.HasValue)
        {
            var to = filters.To.Value;

            query = query.Where(x => x.StartedAt <= to);
        }

        var totalCount = await query.CountAsync();

        var items = await query
            .OrderByDescending(x => x.StartedAt)
            .ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return new PagedResponse<RequestHistoryResponse>(
            items.Select(MapToResponse).ToList(),
            page,
            pageSize,
            totalCount,
            (int)Math.Ceiling(totalCount / (double)pageSize));
    }

    private static RequestHistoryResponse MapToResponse(RequestHistory history)
    {
        return new RequestHistoryResponse(
            history.Id,
            history.ApiRequestId,
            history.UserId,
            history.Method,
            history.Url,
            history.StatusCode,
            history.DurationMs,
            history.IsSuccessful,
            history.ErrorMessage,
            history.StartedAt,
            history.CompletedAt,
            history.ReasonPhrase,
            JsonSerializer.Deserialize<Dictionary<string, string[]>>(
                history.ResponseHeadersJson) ?? new(),
            history.ContentType,
            history.ResponseSizeBytes,
            history.ResponseBodyTruncated);
    }
}
