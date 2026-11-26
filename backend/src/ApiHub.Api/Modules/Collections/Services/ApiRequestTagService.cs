using ApiHub.Api.Data;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class ApiRequestTagService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
{
    public async Task<ApiRequestTagResponse> CreateAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        CreateApiRequestTagRequest request)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var name = request.Name.Trim();

        if (string.IsNullOrWhiteSpace(name) || name.Length > 50)
            throw new ArgumentException(
                "Tag name must contain between 1 and 50 characters.");

        var normalizedName = name.ToLowerInvariant();

        var duplicateExists = await db.ApiRequestTags.AnyAsync(x =>
            x.CollectionId == collectionId &&
            x.Name.ToLower() == normalizedName);

        if (duplicateExists)
            throw new InvalidOperationException(
                "A tag with this name already exists.");

        var color = string.IsNullOrWhiteSpace(request.Color)
            ? "#64748b"
            : request.Color.Trim();

        var tag = new ApiRequestTag
        {
            CollectionId = collectionId,
            Name = name,
            Color = color
        };

        db.ApiRequestTags.Add(tag);
        await db.SaveChangesAsync();

        return MapToResponse(tag);
    }

    public async Task<List<ApiRequestTagResponse>> ListAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId)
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

        var tags = await db.ApiRequestTags
            .Where(x => x.CollectionId == collectionId)
            .OrderBy(x => x.Name)
            .ToListAsync();

        return tags.Select(MapToResponse).ToList();
    }

    public async Task<ApiRequestTagResponse?> UpdateAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid tagId,
        string userId,
        CreateApiRequestTagRequest request)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        var tag = await db.ApiRequestTags
            .FirstOrDefaultAsync(x =>
                x.Id == tagId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (tag is null)
            return null;

        var name = request.Name.Trim();

        if (string.IsNullOrWhiteSpace(name) || name.Length > 50)
            throw new ArgumentException("Invalid tag name.");

        var normalizedName = name.ToLowerInvariant();

        var duplicateExists = await db.ApiRequestTags.AnyAsync(x =>
            x.CollectionId == collectionId &&
            x.Id != tagId &&
            x.Name.ToLower() == normalizedName);

        if (duplicateExists)
            throw new InvalidOperationException(
                "A tag with this name already exists.");

        tag.Name = name;

        if (!string.IsNullOrWhiteSpace(request.Color))
            tag.Color = request.Color.Trim();

        await db.SaveChangesAsync();

        return MapToResponse(tag);
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid tagId,
        string userId)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        var tag = await db.ApiRequestTags
            .FirstOrDefaultAsync(x =>
                x.Id == tagId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (tag is null)
            return false;

        db.ApiRequestTags.Remove(tag);
        await db.SaveChangesAsync();

        return true;
    }

    private static ApiRequestTagResponse MapToResponse(
        ApiRequestTag tag)
    {
        return new ApiRequestTagResponse(
            tag.Id,
            tag.CollectionId,
            tag.Name,
            tag.Color,
            tag.CreatedAt);
    }
}
