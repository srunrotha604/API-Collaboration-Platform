using System.Text.Json;
using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Realtime.DTOs;
using ApiHub.Api.Modules.Realtime.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class ApiRequestService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService,
    WorkspaceEventPublisher eventPublisher,
    ApiRequestFileStorageService fileStorageService)
{
    public async Task<ApiRequestResponse> CreateAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        CreateApiRequestRequest request)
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

        ValidateRequest(
            request.Name,
            request.Method,
            request.Url,
            request.BodyType);

        await ValidateFolderAsync(collectionId, request.FolderId);

        var maxSortOrder = await db.ApiRequests
            .Where(x =>
                x.CollectionId == collectionId &&
                x.FolderId == request.FolderId)
            .Select(x => (int?)x.SortOrder)
            .MaxAsync() ?? -1;

        var now = DateTime.UtcNow;

        var apiRequest = new ApiRequest
        {
            CollectionId = collectionId,
            FolderId = request.FolderId,
            SortOrder = maxSortOrder + 1,
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            Method = request.Method.Trim().ToUpperInvariant(),
            Url = request.Url.Trim(),
            HeadersJson = JsonSerializer.Serialize(
                request.Headers ?? new Dictionary<string, string>()),
            QueryParamsJson = JsonSerializer.Serialize(
                request.QueryParams ?? new Dictionary<string, string>()),
            Body = request.Body,
            BodyType = request.BodyType,
            FormDataJson = JsonSerializer.Serialize(
                request.FormData ?? new List<ApiRequestFormDataItem>()),
            Summary = request.Summary?.Trim(),
            Documentation = request.Documentation,
            IsDeprecated = request.IsDeprecated,
            DeprecationMessage = request.DeprecationMessage?.Trim(),
            CreatedByUserId = userId,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.ApiRequests.Add(apiRequest);

        await db.SaveChangesAsync();

        await eventPublisher.ApiRequestCreatedAsync(
            new ApiRequestCreatedEvent(
                workspaceId,
                collectionId,
                apiRequest.Id,
                apiRequest.FolderId,
                apiRequest.Name,
                apiRequest.Method,
                apiRequest.Url,
                apiRequest.CreatedByUserId,
                apiRequest.CreatedAt));

        return MapToResponse(apiRequest);
    }

    public async Task<PagedResponse<ApiRequestListResponse>> ListAsync(
        Guid workspaceId,
        Guid collectionId,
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

        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var query = db.ApiRequests
            .Where(x => x.CollectionId == collectionId);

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

    public async Task<ApiRequestResponse?> GetByIdAsync(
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

        var apiRequest = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        return apiRequest is null
            ? null
            : MapToResponse(apiRequest);
    }

    public async Task<ApiRequestResponse?> UpdateAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        UpdateApiRequestRequest request)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "Only workspace Owners and Admins can update API requests.");
        }

        var apiRequest = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (apiRequest is null)
            return null;

        if (apiRequest.Version != request.ExpectedVersion)
        {
            throw new DbUpdateConcurrencyException(
                "This API request was modified by another user. Please refresh and try again.");
        }

        ValidateRequest(
            request.Name,
            request.Method,
            request.Url,
            request.BodyType);

        await ValidateFolderAsync(collectionId, request.FolderId);

        apiRequest.Name = request.Name.Trim();
        apiRequest.Description = request.Description?.Trim();
        apiRequest.Method = request.Method.Trim().ToUpperInvariant();
        apiRequest.Url = request.Url.Trim();

        apiRequest.HeadersJson = JsonSerializer.Serialize(
            request.Headers ?? new Dictionary<string, string>());

        apiRequest.QueryParamsJson = JsonSerializer.Serialize(
            request.QueryParams ?? new Dictionary<string, string>());

        apiRequest.Body = request.Body;
        apiRequest.BodyType = request.BodyType;

        if (!string.Equals(
            request.BodyType,
            "binary",
            StringComparison.OrdinalIgnoreCase))
        {
            apiRequest.BinaryFileId = null;
        }

        apiRequest.FormDataJson = JsonSerializer.Serialize(
            request.FormData ?? new List<ApiRequestFormDataItem>());
        apiRequest.FolderId = request.FolderId;
        apiRequest.Summary = request.Summary?.Trim();
        apiRequest.Documentation = request.Documentation;
        apiRequest.IsDeprecated = request.IsDeprecated;
        apiRequest.DeprecationMessage = request.DeprecationMessage?.Trim();
        apiRequest.UpdatedAt = DateTime.UtcNow;
        apiRequest.Version++;

        await db.SaveChangesAsync();

        await eventPublisher.ApiRequestUpdatedAsync(
            new ApiRequestUpdatedEvent(
                workspaceId,
                collectionId,
                apiRequest.Id,
                apiRequest.FolderId,
                apiRequest.Name,
                apiRequest.Method,
                apiRequest.Url,
                apiRequest.UpdatedAt));

        return MapToResponse(apiRequest);
    }

    public async Task<PagedResponse<ApiRequestListResponse>> SearchAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        SearchApiRequestsRequest request)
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

        var page = Math.Max(request.Page, 1);
        var pageSize = Math.Clamp(request.PageSize, 1, 100);

        var query = db.ApiRequests
            .Where(x => x.CollectionId == collectionId);

        if (!string.IsNullOrWhiteSpace(request.Search))
        {
            var search = request.Search.Trim();

            query = query.Where(x =>
                x.Name.Contains(search) ||
                x.Url.Contains(search));
        }

        if (!string.IsNullOrWhiteSpace(request.Method))
        {
            var method = request.Method.Trim().ToUpperInvariant();

            query = query.Where(x => x.Method == method);
        }

        var totalCount = await query.CountAsync();

        var items = await query
            .OrderByDescending(x => x.UpdatedAt)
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

    public async Task<List<ApiRequestListResponse>> ListRootAsync(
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

        return await db.ApiRequests
            .Where(x =>
                x.CollectionId == collectionId &&
                x.FolderId == null)
            .OrderBy(x => x.SortOrder)
            .ThenBy(x => x.Name)
            .ThenBy(x => x.Id)
            .Select(x => new ApiRequestListResponse(
                x.Id,
                x.CollectionId,
                x.FolderId,
                x.Name,
                x.Method,
                x.Url,
                x.UpdatedAt))
            .ToListAsync();
    }

    public async Task<List<ApiRequestListResponse>> ListByFolderAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid folderId,
        string userId)
    {
        var isMember = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!isMember)
            throw new UnauthorizedAccessException();

        var folderExists = await db.CollectionFolders.AnyAsync(x =>
            x.Id == folderId &&
            x.CollectionId == collectionId &&
            db.Collections.Any(c =>
                c.Id == collectionId &&
                c.WorkspaceId == workspaceId));

        if (!folderExists)
            throw new KeyNotFoundException("Folder not found.");

        return await db.ApiRequests
            .Where(x =>
                x.CollectionId == collectionId &&
                x.FolderId == folderId)
            .OrderBy(x => x.SortOrder)
            .ThenBy(x => x.Name)
            .ThenBy(x => x.Id)
            .Select(x => new ApiRequestListResponse(
                x.Id,
                x.CollectionId,
                x.FolderId,
                x.Name,
                x.Method,
                x.Url,
                x.UpdatedAt))
            .ToListAsync();
    }

    public async Task<ApiRequestResponse?> DuplicateAsync(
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

        var original = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (original is null)
            return null;

        var maxSortOrder = await db.ApiRequests
            .Where(x =>
                x.CollectionId == original.CollectionId &&
                x.FolderId == original.FolderId)
            .Select(x => (int?)x.SortOrder)
            .MaxAsync() ?? -1;

        var now = DateTime.UtcNow;

        var duplicate = new ApiRequest
        {
            Id = Guid.NewGuid(),
            CollectionId = original.CollectionId,
            FolderId = original.FolderId,
            SortOrder = maxSortOrder + 1,
            Name = $"{original.Name} (Copy)",
            Description = original.Description,
            Method = original.Method,
            Url = original.Url,
            HeadersJson = original.HeadersJson,
            QueryParamsJson = original.QueryParamsJson,
            Body = original.Body,
            BodyType = original.BodyType,
            FormDataJson = original.FormDataJson,
            Summary = original.Summary,
            Documentation = original.Documentation,
            IsDeprecated = original.IsDeprecated,
            DeprecationMessage = original.DeprecationMessage,
            CreatedByUserId = userId,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.ApiRequests.Add(duplicate);

        await db.SaveChangesAsync();

        return MapToResponse(duplicate);
    }

    public async Task<bool> MoveAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        MoveApiRequestRequest request)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "Only workspace Owners and Admins can move API requests.");
        }

        var apiRequest = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (apiRequest is null)
            return false;

        await ValidateFolderAsync(collectionId, request.FolderId);

        var oldFolderId = apiRequest.FolderId;

        apiRequest.FolderId = request.FolderId;
        apiRequest.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        await eventPublisher.ApiRequestMovedAsync(
            new ApiRequestMovedEvent(
                workspaceId,
                collectionId,
                apiRequest.Id,
                oldFolderId,
                apiRequest.FolderId,
                apiRequest.UpdatedAt));

        return true;
    }

    public async Task<bool> ReorderAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        int newPosition)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        if (newPosition < 0)
            throw new ArgumentException("Position cannot be negative.");

        await using var transaction =
            await db.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Serializable);

        var request = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (request is null)
            return false;

        var folderId = request.FolderId;

        var requests = await db.ApiRequests
            .Where(x =>
                x.CollectionId == collectionId &&
                x.FolderId == folderId)
            .OrderBy(x => x.SortOrder)
            .ThenBy(x => x.Id)
            .ToListAsync();

        var oldIndex = requests.FindIndex(x => x.Id == requestId);

        if (oldIndex == -1)
            return false;

        if (newPosition >= requests.Count)
            newPosition = requests.Count - 1;

        var movedRequest = requests[oldIndex];

        requests.RemoveAt(oldIndex);
        requests.Insert(newPosition, movedRequest);

        for (var i = 0; i < requests.Count; i++)
        {
            requests[i].SortOrder = i;
            requests[i].UpdatedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        await eventPublisher.ApiRequestReorderedAsync(
            new ApiRequestReorderedEvent(
                workspaceId,
                collectionId,
                folderId,
                requests
                    .OrderBy(x => x.SortOrder)
                    .Select(x => x.Id)
                    .ToList()));

        return true;
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "Only workspace Owners and Admins can delete API requests.");
        }

        var apiRequest = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId));

        if (apiRequest is null)
            return false;

        var deletedRequestId = apiRequest.Id;
        var deletedFolderId = apiRequest.FolderId;

        // Load storage keys before the cascade delete removes ApiRequestFiles rows.
        var storageKeys = await fileStorageService.GetStorageKeysForRequestsAsync(
            [deletedRequestId]);

        db.ApiRequests.Remove(apiRequest);

        await db.SaveChangesAsync();

        fileStorageService.DeletePhysicalFiles(storageKeys);

        await eventPublisher.ApiRequestDeletedAsync(
            new ApiRequestDeletedEvent(
                workspaceId,
                collectionId,
                deletedRequestId,
                deletedFolderId));

        return true;
    }

    private async Task ValidateFolderAsync(
        Guid collectionId,
        Guid? folderId)
    {
        if (!folderId.HasValue)
            return;

        var folderExists = await db.CollectionFolders.AnyAsync(x =>
            x.Id == folderId.Value &&
            x.CollectionId == collectionId);

        if (!folderExists)
        {
            throw new ArgumentException(
                "Folder does not exist in this collection.");
        }
    }

    private static void ValidateRequest(
        string name,
        string method,
        string url,
        string? bodyType)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Request name is required.");

        if (name.Trim().Length > 150)
            throw new ArgumentException("Request name cannot exceed 150 characters.");

        var allowedMethods = new[]
        {
            "GET", "POST", "PUT", "PATCH",
            "DELETE", "HEAD", "OPTIONS"
        };

        if (!allowedMethods.Contains(
            method.Trim().ToUpperInvariant()))
        {
            throw new ArgumentException("Unsupported HTTP method.");
        }

        if (string.IsNullOrWhiteSpace(url))
            throw new ArgumentException("Request URL is required.");

        if (url.Trim().Length > 4000)
            throw new ArgumentException("Request URL cannot exceed 4000 characters.");

        var allowedBodyTypes = new[]
        {
            "none", "json", "raw", "form-data",
            "x-www-form-urlencoded", "binary"
        };

        if (bodyType is not null &&
            !allowedBodyTypes.Contains(bodyType))
        {
            throw new ArgumentException("Unsupported body type.");
        }
    }

    private static ApiRequestResponse MapToResponse(
        ApiRequest request)
    {
        return new ApiRequestResponse(
            request.Id,
            request.CollectionId,
            request.FolderId,
            request.Name,
            request.Description,
            request.Method,
            request.Url,
            JsonSerializer.Deserialize<Dictionary<string, string>>(
                request.HeadersJson) ?? new(),
            JsonSerializer.Deserialize<Dictionary<string, string>>(
                request.QueryParamsJson) ?? new(),
            request.Body,
            request.BodyType,
            JsonSerializer.Deserialize<List<ApiRequestFormDataItem>>(
                request.FormDataJson) ?? new(),
            request.CreatedByUserId,
            request.CreatedAt,
            request.UpdatedAt,
            request.Summary,
            request.Documentation,
            request.IsDeprecated,
            request.DeprecationMessage,
            request.Version);
    }
}
