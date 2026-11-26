using Microsoft.EntityFrameworkCore;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Collections.Models;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class ApiRequestFileReader(
    AppDbContext db,
    IConfiguration configuration)
{
    public async Task<(ApiRequestFile File, byte[] Content)> ReadAsync(
        Guid fileId,
        Guid requestId,
        CancellationToken cancellationToken)
    {
        var file = await db.ApiRequestFiles
            .FirstOrDefaultAsync(x =>
                x.Id == fileId &&
                x.ApiRequestId == requestId,
                cancellationToken);

        if (file is null)
            throw new ArgumentException(
                "Uploaded file was not found for this request.");

        var rootPath = configuration["FileStorage:RootPath"];

        if (string.IsNullOrWhiteSpace(rootPath))
        {
            rootPath = Path.Combine(
                AppContext.BaseDirectory,
                "App_Data",
                "request-files");
        }

        var storageDirectory = Path.GetFullPath(rootPath);
        var storagePath = Path.GetFullPath(
            Path.Combine(storageDirectory, file.StorageKey));

        if (!storagePath.StartsWith(
            storageDirectory + Path.DirectorySeparatorChar,
            StringComparison.Ordinal))
        {
            throw new InvalidOperationException(
                "Invalid file storage location.");
        }

        if (!File.Exists(storagePath))
            throw new FileNotFoundException(
                "Uploaded file content is missing.");

        var content = await File.ReadAllBytesAsync(
            storagePath,
            cancellationToken);

        if (content.LongLength != file.SizeBytes)
            throw new InvalidOperationException(
                "Uploaded file size does not match its metadata.");

        return (file, content);
    }
}
