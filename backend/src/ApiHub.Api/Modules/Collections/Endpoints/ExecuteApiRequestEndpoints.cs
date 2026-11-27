using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Environments.Exceptions;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class ExecuteApiRequestEndpoints
{
    public static RouteGroupBuilder MapExecuteApiRequestEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapPost("/execute", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            ICurrentUserService currentUser,
            HttpRequestExecutionService executionService,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await executionService.ExecuteAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId,
                    cancellationToken);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (KeyNotFoundException ex)
            {
                return Results.NotFound(new
                {
                    message = ex.Message
                });
            }
            catch (EnvironmentResolutionException ex)
            {
                return Results.BadRequest(new
                {
                    error = new
                    {
                        code = ex.ErrorCode,
                        message = ex.Message
                    }
                });
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new
                {
                    message = ex.Message
                });
            }
        });

        return endpoints;
    }
}
