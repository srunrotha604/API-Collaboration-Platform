using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Realtime.DTOs;
using ApiHub.Api.Modules.Realtime.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class CollectionService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService,
    WorkspaceEventPublisher eventPublisher,
    WorkspaceNotificationService notificationService,
    ApiRequestFileStorageService fileStorageService)
{
    public async Task<CollectionResponse> CreateAsync(
        Guid workspaceId,
        string userId,
        CreateCollectionRequest request,
        CancellationToken cancellationToken = default)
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

        await db.SaveChangesAsync(cancellationToken);

        await eventPublisher.CollectionCreatedAsync(
            new CollectionCreatedEvent(
                workspaceId,
                collection.Id,
                collection.Name,
                collection.Description,
                collection.CreatedByUserId,
                collection.CreatedAt),
            cancellationToken);

        await notificationService.CreateForWorkspaceMembersAsync(
            workspaceId,
            userId,
            "CollectionCreated",
            $"A new collection '{collection.Name}' was created.",
            "Collection",
            collection.Id,
            cancellationToken);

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
        UpdateCollectionRequest request,
        CancellationToken cancellationToken = default)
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

        await db.SaveChangesAsync(cancellationToken);

        await eventPublisher.CollectionUpdatedAsync(
            new CollectionUpdatedEvent(
                workspaceId,
                collection.Id,
                collection.Name,
                collection.Description,
                collection.UpdatedAt),
            cancellationToken);

        return MapToResponse(collection);
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        CancellationToken cancellationToken = default)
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

        var deletedCollectionId = collection.Id;

        // Load storage keys for all requests in this collection before cascade delete.
        var requestIds = await db.ApiRequests
            .Where(x => x.CollectionId == collectionId)
            .Select(x => x.Id)
            .ToListAsync(cancellationToken);

        var storageKeys = await fileStorageService.GetStorageKeysForRequestsAsync(
            requestIds, cancellationToken);

        db.Collections.Remove(collection);

        await db.SaveChangesAsync(cancellationToken);

        fileStorageService.DeletePhysicalFiles(storageKeys);

        await eventPublisher.CollectionDeletedAsync(
            new CollectionDeletedEvent(workspaceId, deletedCollectionId),
            cancellationToken);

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
