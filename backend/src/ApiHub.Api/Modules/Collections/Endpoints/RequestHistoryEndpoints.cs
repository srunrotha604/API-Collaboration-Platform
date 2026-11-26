using ApiHub.Api.Modules.Collections.DTOs;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class RequestHistoryEndpoints
{
    public static RouteGroupBuilder MapRequestHistoryEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapGet("/", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            int? page,
            int? pageSize,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await historyService.ListAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId,
                    page ?? 1,
                    pageSize ?? 20);

                return Results.Ok(result);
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

        endpoints.MapGet("/search", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            string? search,
            string? method,
            int? statusCode,
            bool? isSuccessful,
            DateTime? from,
            DateTime? to,
            int page = 1,
            int pageSize = 20,
            ICurrentUserService currentUser = null!,
            RequestHistoryService historyService = null!) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var filters = new SearchRequestHistoryRequest(
                    search,
                    method,
                    statusCode,
                    isSuccessful,
                    from,
                    to,
                    page,
                    pageSize);

                var result = await historyService.SearchAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId,
                    filters);

                return Results.Ok(result);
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

        endpoints.MapGet("/{historyId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            Guid historyId,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await historyService.GetByIdAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    historyId,
                    currentUser.UserId);

                return result is null
                    ? Results.NotFound()
                    : Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        endpoints.MapGet("/statistics", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await historyService.GetStatisticsAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId,
                    from,
                    to);

                return Results.Ok(result);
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
        });

        endpoints.MapGet("/export/json", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            string? search,
            string? method,
            int? statusCode,
            bool? isSuccessful,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var filters = new SearchRequestHistoryRequest(
                    search,
                    method,
                    statusCode,
                    isSuccessful,
                    from,
                    to,
                    1,
                    5000);

                var records = await historyService.ExportAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId,
                    filters);

                return Results.File(
                    System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(records),
                    "application/json",
                    $"apihub-history-{requestId}.json");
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

        endpoints.MapGet("/export/csv", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            string? search,
            string? method,
            int? statusCode,
            bool? isSuccessful,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var filters = new SearchRequestHistoryRequest(
                    search,
                    method,
                    statusCode,
                    isSuccessful,
                    from,
                    to,
                    1,
                    5000);

                var records = await historyService.ExportAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId,
                    filters);

                var csv = RequestHistoryCsvExporter.Export(records);

                return Results.File(
                    csv,
                    "text/csv; charset=utf-8",
                    $"apihub-history-{requestId}.csv");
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

        endpoints.MapDelete("/{historyId:guid}", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            Guid historyId,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var deleted = await historyService.DeleteAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    historyId,
                    currentUser.UserId);

                return deleted
                    ? Results.NoContent()
                    : Results.NotFound();
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        });

        endpoints.MapDelete("/", async (
            Guid workspaceId,
            Guid collectionId,
            Guid requestId,
            ICurrentUserService currentUser,
            RequestHistoryService historyService) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var deletedCount = await historyService.DeleteAllForRequestAsync(
                    workspaceId,
                    collectionId,
                    requestId,
                    currentUser.UserId);

                return Results.Ok(new { deletedCount });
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
