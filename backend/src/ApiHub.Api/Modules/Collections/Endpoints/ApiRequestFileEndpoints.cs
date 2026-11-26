using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class ApiRequestFileEndpoints
{
    public static RouteGroupBuilder MapApiRequestFileEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPost("/{requestId:guid}/files", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            IFormFile file,
            ICurrentUserService currentUser,
            ApiRequestFileStorageService storageService,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var uploadedFile = await storageService.UploadAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId,
                    file,
                    cancellationToken);

                return Results.Created(
                    $"/api/v1/workspaces/{workspaceId}/collections/{collectionId}/requests/{requestId}/files/{uploadedFile.Id}",
                    new
                    {
                        uploadedFile.Id,
                        uploadedFile.ApiRequestId,
                        uploadedFile.OriginalFileName,
                        uploadedFile.ContentType,
                        uploadedFile.SizeBytes,
                        uploadedFile.CreatedAt
                    });
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (KeyNotFoundException ex)
            {
                return Results.NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        })
        .DisableAntiforgery();

        return endpoints;
    }
}
