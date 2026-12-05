using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Realtime.DTOs;
using ApiHub.Api.Modules.Realtime.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class CollectionFolderService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService,
    WorkspaceEventPublisher eventPublisher,
    ApiRequestFileStorageService fileStorageService)
{
    public async Task<CollectionFolderResponse> CreateAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        CreateCollectionFolderRequest request,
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

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId);

        if (!collectionExists)
        {
            throw new KeyNotFoundException(
                "Collection not found.");
        }

        var name = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException(
                "Folder name is required.");
        }

        if (name.Length > 150)
        {
            throw new ArgumentException(
                "Folder name cannot exceed 150 characters.");
        }

        if (request.ParentFolderId.HasValue)
        {
            var parentExists = await db.CollectionFolders.AnyAsync(x =>
                x.Id == request.ParentFolderId.Value &&
                x.CollectionId == collectionId);

            if (!parentExists)
            {
                throw new ArgumentException(
                    "Parent folder does not exist in this collection.");
            }
        }

        var now = DateTime.UtcNow;

        var folder = new CollectionFolder
        {
            CollectionId = collectionId,
            ParentFolderId = request.ParentFolderId,
            Name = name,
            Description = request.Description?.Trim(),
            CreatedByUserId = userId,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.CollectionFolders.Add(folder);

        await db.SaveChangesAsync(cancellationToken);

        await eventPublisher.FolderCreatedAsync(
            new FolderCreatedEvent(
                workspaceId,
                collectionId,
                folder.Id,
                folder.ParentFolderId,
                folder.Name,
                folder.Description,
                folder.CreatedByUserId,
                folder.CreatedAt),
            cancellationToken);

        return MapToResponse(folder);
    }

    public async Task<List<CollectionFolderListResponse>> ListAsync(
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

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId);

        if (!collectionExists)
        {
            throw new KeyNotFoundException(
                "Collection not found.");
        }

        return await db.CollectionFolders
            .Where(x => x.CollectionId == collectionId)
            .OrderBy(x => x.Name)
            .Select(x => new CollectionFolderListResponse(
                x.Id,
                x.CollectionId,
                x.ParentFolderId,
                x.Name,
                x.CreatedAt,
                x.UpdatedAt))
            .ToListAsync();
    }

    public async Task<CollectionFolderResponse?> GetByIdAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid folderId,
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

        var folder = await db.CollectionFolders
            .FirstOrDefaultAsync(x =>
                x.Id == folderId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        return folder is null
            ? null
            : MapToResponse(folder);
    }

    public async Task<CollectionFolderResponse?> UpdateAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid folderId,
        string userId,
        UpdateCollectionFolderRequest request,
        CancellationToken cancellationToken = default)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "Only workspace Owners and Admins can update folders.");
        }

        var folder = await db.CollectionFolders
            .FirstOrDefaultAsync(x =>
                x.Id == folderId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (folder is null)
        {
            return null;
        }

        var name = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException(
                "Folder name is required.");
        }

        if (name.Length > 150)
        {
            throw new ArgumentException(
                "Folder name cannot exceed 150 characters.");
        }

        folder.Name = name;
        folder.Description = request.Description?.Trim();
        folder.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(cancellationToken);

        await eventPublisher.FolderUpdatedAsync(
            new FolderUpdatedEvent(
                workspaceId,
                collectionId,
                folder.Id,
                folder.Name,
                folder.Description,
                folder.UpdatedAt),
            cancellationToken);

        return MapToResponse(folder);
    }

    public async Task<bool> MoveAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid folderId,
        string userId,
        MoveCollectionFolderRequest request,
        CancellationToken cancellationToken = default)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "Only workspace Owners and Admins can move folders.");
        }

        var folder = await db.CollectionFolders
            .FirstOrDefaultAsync(x =>
                x.Id == folderId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (folder is null)
        {
            return false;
        }

        if (request.ParentFolderId == folderId)
        {
            throw new InvalidOperationException(
                "A folder cannot be moved into itself.");
        }

        if (request.ParentFolderId.HasValue)
        {
            var parent = await db.CollectionFolders
                .FirstOrDefaultAsync(x =>
                    x.Id == request.ParentFolderId.Value &&
                    x.CollectionId == collectionId);

            if (parent is null)
            {
                throw new ArgumentException(
                    "Target parent folder does not exist in this collection.");
            }

            var descendants = await GetDescendantIdsAsync(
                collectionId,
                folderId);

            if (descendants.Contains(parent.Id))
            {
                throw new InvalidOperationException(
                    "A folder cannot be moved into one of its descendants.");
            }
        }

        var oldParentFolderId = folder.ParentFolderId;

        folder.ParentFolderId = request.ParentFolderId;
        folder.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(cancellationToken);

        await eventPublisher.FolderMovedAsync(
            new FolderMovedEvent(
                workspaceId,
                collectionId,
                folder.Id,
                oldParentFolderId,
                folder.ParentFolderId,
                folder.UpdatedAt),
            cancellationToken);

        return true;
    }

    public async Task<List<CollectionFolderTreeResponse>> GetTreeAsync(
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

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId);

        if (!collectionExists)
        {
            throw new KeyNotFoundException("Collection not found.");
        }

        var folders = await db.CollectionFolders
            .Where(x => x.CollectionId == collectionId)
            .OrderBy(x => x.Name)
            .ToListAsync();

        var folderMap = folders.ToDictionary(
            x => x.Id,
            x => new CollectionFolderTreeResponse(
                x.Id,
                x.CollectionId,
                x.ParentFolderId,
                x.Name,
                x.Description,
                x.CreatedAt,
                x.UpdatedAt,
                new List<CollectionFolderTreeResponse>()
            )
        );

        var roots = new List<CollectionFolderTreeResponse>();

        foreach (var folder in folders)
        {
            var current = folderMap[folder.Id];

            if (folder.ParentFolderId is null)
            {
                roots.Add(current);
            }
            else if (folderMap.TryGetValue(
                folder.ParentFolderId.Value,
                out var parent))
            {
                parent.Children.Add(current);
            }
        }

        return roots;
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid folderId,
        string userId,
        CancellationToken cancellationToken = default)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "Only workspace Owners and Admins can delete folders.");
        }

        var folder = await db.CollectionFolders
            .FirstOrDefaultAsync(x =>
                x.Id == folderId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (folder is null)
        {
            return false;
        }

        var descendantIds = await GetDescendantIdsAsync(
            collectionId,
            folderId);

        var foldersToDelete = await db.CollectionFolders
            .Where(x =>
                x.Id == folderId ||
                descendantIds.Contains(x.Id))
            .ToListAsync();

        var deletedFolderIds = descendantIds
            .Append(folder.Id)
            .ToList();

        // Collect request IDs that will be cascade-deleted with the folders so we
        // can remove their physical files after the DB records are gone.
        var requestIdsInFolders = await db.ApiRequests
            .Where(x => deletedFolderIds.Contains(x.FolderId!.Value))
            .Select(x => x.Id)
            .ToListAsync(cancellationToken);

        var storageKeys = await fileStorageService.GetStorageKeysForRequestsAsync(
            requestIdsInFolders, cancellationToken);

        db.CollectionFolders.RemoveRange(foldersToDelete);

        await db.SaveChangesAsync(cancellationToken);

        fileStorageService.DeletePhysicalFiles(storageKeys);

        await eventPublisher.FolderDeletedAsync(
            new FolderDeletedEvent(
                workspaceId,
                collectionId,
                folder.Id,
                deletedFolderIds),
            cancellationToken);

        return true;
    }

    private async Task<HashSet<Guid>> GetDescendantIdsAsync(
        Guid collectionId,
        Guid folderId)
    {
        var descendants = new HashSet<Guid>();
        var pending = new Queue<Guid>();

        pending.Enqueue(folderId);

        while (pending.Count > 0)
        {
            var currentId = pending.Dequeue();

            var childIds = await db.CollectionFolders
                .Where(x =>
                    x.CollectionId == collectionId &&
                    x.ParentFolderId == currentId)
                .Select(x => x.Id)
                .ToListAsync();

            foreach (var childId in childIds)
            {
                if (descendants.Add(childId))
                {
                    pending.Enqueue(childId);
                }
            }
        }

        return descendants;
    }

    private static CollectionFolderResponse MapToResponse(
        CollectionFolder folder)
    {
        return new CollectionFolderResponse(
            folder.Id,
            folder.CollectionId,
            folder.ParentFolderId,
            folder.Name,
            folder.Description,
            folder.CreatedByUserId,
            folder.CreatedAt,
            folder.UpdatedAt);
    }
}
