using Microsoft.EntityFrameworkCore;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Workspaces.Services;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class ApiRequestBinaryFileService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
{
    public async Task<bool> SetBinaryFileAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        Guid fileId,
        string userId,
        CancellationToken cancellationToken)
    {
        var canManage =
            await authorizationService.CanManageMembersAsync(
                workspaceId,
                userId);

        if (!canManage)
            throw new UnauthorizedAccessException();

        var request = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                x.Collection.WorkspaceId == workspaceId,
                cancellationToken);

        if (request is null)
            throw new KeyNotFoundException("API request not found.");

        var file = await db.ApiRequestFiles
            .FirstOrDefaultAsync(x =>
                x.Id == fileId &&
                x.ApiRequestId == requestId,
                cancellationToken);

        if (file is null)
            throw new KeyNotFoundException(
                "Uploaded file does not belong to this request.");

        request.BinaryFileId = file.Id;
        request.BodyType = "binary";
        request.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(cancellationToken);

        return true;
    }
}
