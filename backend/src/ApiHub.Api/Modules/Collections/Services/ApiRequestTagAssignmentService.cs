using ApiHub.Api.Data;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class ApiRequestTagAssignmentService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
{
    public async Task<List<ApiRequestTagResponse>> AssignAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        AssignApiRequestTagsRequest request)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        var apiRequest = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (apiRequest is null)
            throw new KeyNotFoundException("API request not found.");

        var tagIds = request.TagIds.Distinct().ToList();

        var tags = await db.ApiRequestTags
            .Where(x =>
                x.CollectionId == collectionId &&
                tagIds.Contains(x.Id))
            .ToListAsync();

        if (tags.Count != tagIds.Count)
            throw new ArgumentException(
                "One or more tags are invalid for this collection.");

        var existingAssignments = await db.ApiRequestTagAssignments
            .Where(x => x.ApiRequestId == requestId)
            .ToListAsync();

        db.ApiRequestTagAssignments.RemoveRange(existingAssignments);

        foreach (var tag in tags)
        {
            db.ApiRequestTagAssignments.Add(
                new ApiRequestTagAssignment
                {
                    ApiRequestId = requestId,
                    TagId = tag.Id
                });
        }

        await db.SaveChangesAsync();

        return tags
            .OrderBy(x => x.Name)
            .Select(x => new ApiRequestTagResponse(
                x.Id,
                x.CollectionId,
                x.Name,
                x.Color,
                x.CreatedAt))
            .ToList();
    }

    public async Task<PagedResponse<ApiRequestListResponse>> GetRequestsByTagAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid tagId,
        string userId,
        int page,
        int pageSize)
    {
        var isMember = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!isMember)
            throw new UnauthorizedAccessException();

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var tagExists = await db.ApiRequestTags.AnyAsync(x =>
            x.Id == tagId &&
            x.CollectionId == collectionId);

        if (!tagExists)
            throw new KeyNotFoundException("Tag not found.");

        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query =
            from assignment in db.ApiRequestTagAssignments
            join apiRequest in db.ApiRequests
                on assignment.ApiRequestId equals apiRequest.Id
            where assignment.TagId == tagId
                && apiRequest.CollectionId == collectionId
            select apiRequest;

        var totalCount = await query.CountAsync();

        var items = await query
            .OrderBy(x => x.SortOrder)
            .ThenBy(x => x.Name)
            .ThenBy(x => x.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new ApiRequestListResponse(
                x.Id,
                x.CollectionId,
                x.FolderId,
                x.Name,
                x.Method,
                x.Url,
                x.UpdatedAt))
            .ToListAsync();

        var totalPages = (int)Math.Ceiling(
            totalCount / (double)pageSize);

        return new PagedResponse<ApiRequestListResponse>(
            items,
            page,
            pageSize,
            totalCount,
            totalPages);
    }

    public async Task<List<ApiRequestTagResponse>> GetAssignedAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId)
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

        return await db.ApiRequestTagAssignments
            .Where(x => x.ApiRequestId == requestId)
            .Join(
                db.ApiRequestTags,
                assignment => assignment.TagId,
                tag => tag.Id,
                (assignment, tag) => new ApiRequestTagResponse(
                    tag.Id,
                    tag.CollectionId,
                    tag.Name,
                    tag.Color,
                    tag.CreatedAt))
            .OrderBy(x => x.Name)
            .ToListAsync();
    }
}
