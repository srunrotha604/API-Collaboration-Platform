using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Identity.Services;

namespace ApiHub.Api.Modules.Collections.Endpoints;

public static class WorkspaceExecutionAnalyticsEndpoints
{
    public static RouteGroupBuilder MapWorkspaceExecutionAnalyticsEndpoints(
        this RouteGroupBuilder group)
    {
        group.MapGet("/analytics/execution-overview", async (
            Guid workspaceId,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetOverviewAsync(
                    workspaceId,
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

        group.MapGet("/analytics/execution-time-series", async (
            Guid workspaceId,
            DateTime from,
            DateTime to,
            string interval,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetTimeSeriesAsync(
                    workspaceId,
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
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken,
            int limit = 20) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetFailureAnalyticsAsync(
                    workspaceId,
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

        group.MapGet("/analytics/performance-rankings", async (
            Guid workspaceId,
            DateTime? from,
            DateTime? to,
            int? limit,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetPerformanceRankingsAsync(
                    workspaceId,
                    currentUser.UserId,
                    from,
                    to,
                    limit ?? 10,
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

        group.MapGet("/analytics/request-usage", async (
            Guid workspaceId,
            DateTime? from,
            DateTime? to,
            int? limit,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetRequestUsageAsync(
                    workspaceId,
                    currentUser.UserId,
                    from,
                    to,
                    limit ?? 10,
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

        group.MapGet("/analytics/latency", async (
            Guid workspaceId,
            DateTime? from,
            DateTime? to,
            int? limit,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetLatencyAnalyticsAsync(
                    workspaceId,
                    currentUser.UserId,
                    from,
                    to,
                    limit ?? 10,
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
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetHealthAsync(
                    workspaceId,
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

        group.MapGet("/analytics/performance-regression", async (
            Guid workspaceId,
            DateTime currentPeriodTo,
            int? periodDays,
            double? thresholdPercentage,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetPerformanceRegressionAsync(
                    workspaceId,
                    currentUser.UserId,
                    currentPeriodTo,
                    periodDays ?? 7,
                    thresholdPercentage ?? 50,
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

        group.MapGet("/analytics/dashboard", async (
            Guid workspaceId,
            DateTime? from,
            DateTime? to,
            ICurrentUserService currentUser,
            WorkspaceExecutionAnalyticsService service,
            CancellationToken cancellationToken) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
                return Results.Unauthorized();

            try
            {
                var result = await service.GetDashboardAsync(
                    workspaceId,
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
