using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class CollectionService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
{
    public async Task<CollectionResponse> CreateAsync(
        Guid workspaceId,
        string userId,
        CreateCollectionRequest request)
    {
        var isMember = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!isMember)
        {
            throw new UnauthorizedAccessException(
                "You are not a member of this workspace.");
        }

        var name = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException(
                "Collection name is required.");
        }

        if (name.Length > 150)
        {
            throw new ArgumentException(
                "Collection name cannot exceed 150 characters.");
        }

        var collection = new Collection
        {
            WorkspaceId = workspaceId,
            Name = name,
            Description = request.Description?.Trim(),
            CreatedByUserId = userId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        db.Collections.Add(collection);

        await db.SaveChangesAsync();

        return MapToResponse(collection);
    }

    public async Task<List<CollectionListResponse>> ListAsync(
        Guid workspaceId,
        string userId)
    {
        var isMember = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!isMember)
        {
            throw new UnauthorizedAccessException(
                "You are not a member of this workspace.");
        }

        return await db.Collections
            .Where(x => x.WorkspaceId == workspaceId)
            .OrderBy(x => x.Name)
            .Select(x => new CollectionListResponse(
                x.Id,
                x.WorkspaceId,
                x.Name,
                x.Description,
                x.CreatedByUserId,
                x.CreatedAt,
                x.UpdatedAt))
            .ToListAsync();
    }

    public async Task<CollectionResponse?> GetByIdAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId)
    {
        var isMember = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!isMember)
        {
            throw new UnauthorizedAccessException(
                "You are not a member of this workspace.");
        }

        var collection = await db.Collections
            .FirstOrDefaultAsync(x =>
                x.Id == collectionId &&
                x.WorkspaceId == workspaceId);

        return collection is null
            ? null
            : MapToResponse(collection);
    }

    public async Task<CollectionResponse?> UpdateAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        UpdateCollectionRequest request)
    {
        var canManage = await authorizationService
            .CanManageMembersAsync(workspaceId, userId);

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "Only workspace Owners and Admins can update collections.");
        }

        var collection = await db.Collections
            .FirstOrDefaultAsync(x =>
                x.Id == collectionId &&
                x.WorkspaceId == workspaceId);

        if (collection is null)
        {
            return null;
        }

        var name = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException(
                "Collection name is required.");
        }

        if (name.Length > 150)
        {
            throw new ArgumentException(
                "Collection name cannot exceed 150 characters.");
        }

        collection.Name = name;
        collection.Description = request.Description?.Trim();
        collection.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        return MapToResponse(collection);
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId)
    {
        var canManage = await authorizationService
            .CanManageMembersAsync(workspaceId, userId);

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "Only workspace Owners and Admins can delete collections.");
        }

        var collection = await db.Collections
            .FirstOrDefaultAsync(x =>
                x.Id == collectionId &&
                x.WorkspaceId == workspaceId);

        if (collection is null)
        {
            return false;
        }

        db.Collections.Remove(collection);

        await db.SaveChangesAsync();

        return true;
    }

    private static CollectionResponse MapToResponse(Collection collection)
    {
        return new CollectionResponse(
            collection.Id,
            collection.WorkspaceId,
            collection.Name,
            collection.Description,
            collection.CreatedByUserId,
            collection.CreatedAt,
            collection.UpdatedAt);
    }
}
