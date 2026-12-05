using Microsoft.EntityFrameworkCore;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Workspaces.Services;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class ApiRequestFileStorageService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService,
    IConfiguration configuration,
    ILogger<ApiRequestFileStorageService> logger)
{
    private const long MaxFileSize = 10 * 1024 * 1024;

    public async Task<ApiRequestFile> UploadAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        IFormFile file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
            throw new ArgumentException("A file is required.");

        if (file.Length > MaxFileSize)
            throw new ArgumentException("Maximum file size is 10 MiB.");

        var canManage =
            await authorizationService.CanManageMembersAsync(
                workspaceId,
                userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        var request = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId,
                cancellationToken);

        if (request is null)
            throw new KeyNotFoundException("API request not found.");

        var collection = await db.Collections
            .FirstOrDefaultAsync(x =>
                x.Id == collectionId &&
                x.WorkspaceId == workspaceId,
                cancellationToken);

        if (collection is null)
            throw new KeyNotFoundException("Collection not found.");

        var rootPath = configuration["FileStorage:RootPath"];

        if (string.IsNullOrWhiteSpace(rootPath))
        {
            rootPath = Path.Combine(
                AppContext.BaseDirectory,
                "App_Data",
                "request-files");
        }

        var storageDirectory = Path.GetFullPath(rootPath);
        Directory.CreateDirectory(storageDirectory);

        var storageKey = Guid.NewGuid().ToString("N");
        var storagePath = Path.Combine(storageDirectory, storageKey);

        try
        {
            await using (var output = new FileStream(
                storagePath,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                81920,
                FileOptions.Asynchronous))
            {
                await file.CopyToAsync(output, cancellationToken);
            }

            var originalFileName = Path.GetFileName(file.FileName);

            if (string.IsNullOrWhiteSpace(originalFileName))
                originalFileName = "uploaded-file";

            if (originalFileName.Length > 255)
                originalFileName = originalFileName[..255];

            var uploadedFile = new ApiRequestFile
            {
                ApiRequestId = requestId,
                OriginalFileName = originalFileName,
                StorageKey = storageKey,
                ContentType = string.IsNullOrWhiteSpace(file.ContentType)
                    ? "application/octet-stream"
                    : file.ContentType,
                SizeBytes = file.Length,
                UploadedByUserId = userId
            };

            db.ApiRequestFiles.Add(uploadedFile);

            await db.SaveChangesAsync(cancellationToken);

            return uploadedFile;
        }
        catch
        {
            if (File.Exists(storagePath))
                File.Delete(storagePath);

            throw;
        }
    }

    // Loads storage keys for the given request IDs (before the DB records are removed)
    // then deletes the physical files. Call BEFORE SaveChanges that cascades ApiRequestFiles.
    public async Task<IReadOnlyList<string>> GetStorageKeysForRequestsAsync(
        IEnumerable<Guid> requestIds,
        CancellationToken cancellationToken = default)
    {
        var ids = requestIds.ToList();
        if (ids.Count == 0)
            return [];

        return await db.ApiRequestFiles
            .Where(x => ids.Contains(x.ApiRequestId))
            .Select(x => x.StorageKey)
            .ToListAsync(cancellationToken);
    }

    // Deletes physical files for the given storage keys. Best-effort — logs but does not throw.
    public void DeletePhysicalFiles(IReadOnlyList<string> storageKeys)
    {
        if (storageKeys.Count == 0)
            return;

        var rootPath = configuration["FileStorage:RootPath"];

        if (string.IsNullOrWhiteSpace(rootPath))
        {
            rootPath = Path.Combine(
                AppContext.BaseDirectory,
                "App_Data",
                "request-files");
        }

        var storageDirectory = Path.GetFullPath(rootPath);

        foreach (var key in storageKeys)
        {
            try
            {
                var storagePath = Path.GetFullPath(
                    Path.Combine(storageDirectory, key));

                if (!storagePath.StartsWith(
                    storageDirectory + Path.DirectorySeparatorChar,
                    StringComparison.Ordinal))
                {
                    continue;
                }

                if (File.Exists(storagePath))
                    File.Delete(storagePath);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex,
                    "Failed to delete uploaded file with storage key {StorageKey}.",
                    key);
            }
        }
    }
}
