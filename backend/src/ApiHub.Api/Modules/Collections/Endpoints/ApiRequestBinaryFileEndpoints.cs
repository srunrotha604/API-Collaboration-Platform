using ApiHub.Api.Modules.Collections.DTOs;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class ApiRequestBinaryFileEndpoints
{
    public static RouteGroupBuilder MapApiRequestBinaryFileEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPut("/{requestId:guid}/binary-file", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            SetApiRequestBinaryFileRequest request,
            ICurrentUserService currentUser,
            ApiRequestBinaryFileService binaryFileService,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                await binaryFileService.SetBinaryFileAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    request.FileId,
                    currentUser.UserId,
                    cancellationToken);

                return Results.NoContent();
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (KeyNotFoundException ex)
            {
                return Results.NotFound(new { message = ex.Message });
            }
        });

        return endpoints;
    }
}
