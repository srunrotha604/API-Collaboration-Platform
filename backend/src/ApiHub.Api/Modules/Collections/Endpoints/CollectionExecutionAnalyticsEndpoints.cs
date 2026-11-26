using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class CollectionExecutionAnalyticsEndpoints
{
    public static RouteGroupBuilder MapCollectionExecutionAnalyticsEndpoints(
        this RouteGroupBuilder group)
    {
        group.MapGet("/analytics/execution-statistics", async (
            Guid workspaceId,
            Guid collectionId,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            CollectionExecutionAnalyticsService analyticsService,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await analyticsService.GetStatisticsAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    from,
                    to,
                    cancellationToken);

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
        }).RequireAuthorization();

        group.MapGet("/analytics/execution-time-series", async (
            Guid workspaceId,
            Guid collectionId,
            DateTime from,
            DateTime to,
            string interval = "day",
            ICurrentUserService currentUser = null!,
            CollectionExecutionAnalyticsService analyticsService = null!,
            CancellationToken cancellationToken = default) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await analyticsService.GetTimeSeriesAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    from,
                    to,
                    interval,
                    cancellationToken);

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
        }).RequireAuthorization();

        group.MapGet("/analytics/slow-requests", async (
            Guid workspaceId,
            Guid collectionId,
            long thresholdMs = 1000,
            DateTime? from = null,
            DateTime? to = null,
            int limit = 20,
            ICurrentUserService currentUser = null!,
            CollectionExecutionAnalyticsService analyticsService = null!,
            CancellationToken cancellationToken = default) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await analyticsService.GetSlowRequestsAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    thresholdMs,
                    from,
                    to,
                    limit,
                    cancellationToken);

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
        }).RequireAuthorization();

        group.MapGet("/analytics/performance-regressions", async (
            Guid workspaceId,
            Guid collectionId,
            DateTime currentPeriodTo,
            int periodDays = 7,
            double regressionThresholdPercentage = 50,
            ICurrentUserService currentUser = null!,
            CollectionExecutionAnalyticsService analyticsService = null!,
            CancellationToken cancellationToken = default) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await analyticsService.GetPerformanceRegressionsAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    currentPeriodTo,
                    periodDays,
                    regressionThresholdPercentage,
                    cancellationToken);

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
        }).RequireAuthorization();

        group.MapGet("/analytics/latency-percentiles", async (
            Guid workspaceId,
            Guid collectionId,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            CollectionExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetLatencyPercentilesAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    from,
                    to,
                    cancellationToken);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (KeyNotFoundException)
            {
                return Results.NotFound();
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        }).RequireAuthorization();

        group.MapGet("/analytics/failures", async (
            Guid workspaceId,
            Guid collectionId,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            CollectionExecutionAnalyticsService service,
            CancellationToken cancellationToken,
            int limit = 20) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetFailureAnalyticsAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    from,
                    to,
                    limit,
                    cancellationToken);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (KeyNotFoundException)
            {
                return Results.NotFound();
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        }).RequireAuthorization();

        group.MapGet("/analytics/request-health", async (
            Guid workspaceId,
            Guid collectionId,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            CollectionExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetRequestHealthAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    from,
                    to,
                    cancellationToken);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (KeyNotFoundException)
            {
                return Results.NotFound();
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        }).RequireAuthorization();

        group.MapGet("/analytics/health", async (
            Guid workspaceId,
            Guid collectionId,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            CollectionExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetCollectionHealthAsync(
                    workspaceId,
                    collectionId,
                    currentUser.UserId,
                    from,
                    to,
                    cancellationToken);

                return Results.Ok(result);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (KeyNotFoundException)
            {
                return Results.NotFound();
            }
            catch (ArgumentException ex)
            {
                return Results.BadRequest(new { message = ex.Message });
            }
        }).RequireAuthorization();

        return group;
    }
}
