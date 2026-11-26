using ApiHub.Api.Data;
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

        var items = await query
            .OrderByDescending(x => x.StartedAt)
            .ThenByDescending(x => x.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new RequestHistoryResponse(
                x.Id,
                x.ApiRequestId,
                x.UserId,
                x.Method,
                x.Url,
                x.StatusCode,
                x.DurationMs,
                x.IsSuccessful,
                x.ErrorMessage,
                x.StartedAt,
                x.CompletedAt))
            .ToListAsync();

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
            .Select(x => new RequestHistoryResponse(
                x.Id,
                x.ApiRequestId,
                x.UserId,
                x.Method,
                x.Url,
                x.StatusCode,
                x.DurationMs,
                x.IsSuccessful,
                x.ErrorMessage,
                x.StartedAt,
                x.CompletedAt))
            .FirstOrDefaultAsync();

        return history;
    }
}
