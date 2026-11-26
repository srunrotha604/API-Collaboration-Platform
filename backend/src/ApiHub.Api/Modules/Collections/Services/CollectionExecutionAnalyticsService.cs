using ApiHub.Api.Data;
using ApiHub.Api.Modules.Collections.DTOs;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class CollectionExecutionAnalyticsService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
{
    public async Task<CollectionExecutionStatisticsResponse> GetStatisticsAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        DateTime? from = null,
        DateTime? to = null,
        CancellationToken cancellationToken = default)
    {
        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId,
            cancellationToken);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var query = db.RequestHistories
            .AsNoTracking()
            .Where(x => db.ApiRequests.Any(r =>
                r.Id == x.ApiRequestId &&
                r.CollectionId == collectionId));

        if (from.HasValue)
            query = query.Where(x => x.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.StartedAt <= to.Value);

        var total = await query.LongCountAsync(cancellationToken);

        if (total == 0)
        {
            return new CollectionExecutionStatisticsResponse(
                collectionId,
                0, 0, 0, 0, 0, null, null,
                new Dictionary<int, long>(),
                new Dictionary<string, long>(),
                new List<MostExecutedRequestResponse>());
        }

        var successful = await query.LongCountAsync(
            x => x.IsSuccessful,
            cancellationToken);

        var failed = total - successful;

        var average = await query.AverageAsync(
            x => (double?)x.DurationMs,
            cancellationToken) ?? 0;

        var fastest = await query.MinAsync(
            x => (long?)x.DurationMs,
            cancellationToken);

        var slowest = await query.MaxAsync(
            x => (long?)x.DurationMs,
            cancellationToken);

        var statusGroups = await query
            .Where(x => x.StatusCode.HasValue)
            .GroupBy(x => x.StatusCode!.Value)
            .Select(g => new
            {
                StatusCode = g.Key,
                Count = g.LongCount()
            })
            .ToListAsync(cancellationToken);

        var methodGroups = await query
            .GroupBy(x => x.Method)
            .Select(g => new
            {
                Method = g.Key,
                Count = g.LongCount()
            })
            .ToListAsync(cancellationToken);

        var mostExecuted = await (
            from h in query
            join r in db.ApiRequests on h.ApiRequestId equals r.Id
            group h by new { h.ApiRequestId, r.Name } into g
            orderby g.LongCount() descending
            select new MostExecutedRequestResponse(
                g.Key.ApiRequestId,
                g.Key.Name,
                g.LongCount()))
            .Take(10)
            .ToListAsync(cancellationToken);

        return new CollectionExecutionStatisticsResponse(
            collectionId,
            total,
            successful,
            failed,
            Math.Round(successful * 100.0 / total, 2),
            Math.Round(average, 2),
            fastest,
            slowest,
            statusGroups.ToDictionary(x => x.StatusCode, x => x.Count),
            methodGroups.ToDictionary(x => x.Method, x => x.Count),
            mostExecuted);
    }

    public async Task<ExecutionTimeSeriesResponse> GetTimeSeriesAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        DateTime from,
        DateTime to,
        string interval = "day",
        CancellationToken cancellationToken = default)
    {
        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        if (from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (interval is not ("hour" or "day"))
            throw new ArgumentException(
                "Interval must be 'hour' or 'day'.");

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId,
            cancellationToken);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var histories = await db.RequestHistories
            .AsNoTracking()
            .Where(x =>
                db.ApiRequests.Any(r =>
                    r.Id == x.ApiRequestId &&
                    r.CollectionId == collectionId) &&
                x.StartedAt >= from &&
                x.StartedAt <= to)
            .Select(x => new
            {
                x.StartedAt,
                x.DurationMs,
                x.IsSuccessful
            })
            .ToListAsync(cancellationToken);

        var grouped = interval == "hour"
            ? histories.GroupBy(x => new DateTime(
                x.StartedAt.Year,
                x.StartedAt.Month,
                x.StartedAt.Day,
                x.StartedAt.Hour,
                0,
                0,
                DateTimeKind.Utc))
            : histories.GroupBy(x => new DateTime(
                x.StartedAt.Year,
                x.StartedAt.Month,
                x.StartedAt.Day,
                0,
                0,
                0,
                DateTimeKind.Utc));

        var points = grouped
            .Select(g =>
            {
                var total = g.LongCount();
                var successful = g.LongCount(x => x.IsSuccessful);

                return new ExecutionTimeSeriesPoint(
                    g.Key,
                    total,
                    successful,
                    total - successful,
                    Math.Round(g.Average(x => (double)x.DurationMs), 2));
            })
            .OrderBy(x => x.Timestamp)
            .ToList();

        return new ExecutionTimeSeriesResponse(interval, from, to, points);
    }

    public async Task<SlowRequestStatisticsResponse> GetSlowRequestsAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        long thresholdMs = 1000,
        DateTime? from = null,
        DateTime? to = null,
        int limit = 20,
        CancellationToken cancellationToken = default)
    {
        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        if (thresholdMs < 1)
            throw new ArgumentException(
                "Threshold must be greater than zero.");

        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        limit = Math.Clamp(limit, 1, 100);

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId,
            cancellationToken);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var query = db.RequestHistories
            .AsNoTracking()
            .Where(x => db.ApiRequests.Any(r =>
                r.Id == x.ApiRequestId &&
                r.CollectionId == collectionId));

        if (from.HasValue)
            query = query.Where(x => x.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.StartedAt <= to.Value);

        var total = await query.LongCountAsync(cancellationToken);

        var slowQuery = query.Where(x => x.DurationMs >= thresholdMs);

        var slowCount = await slowQuery.LongCountAsync(cancellationToken);

        var averageSlowDuration = slowCount == 0
            ? 0
            : await slowQuery.AverageAsync(
                x => (double)x.DurationMs,
                cancellationToken);

        var slowest = await (
            from h in slowQuery
            join r in db.ApiRequests on h.ApiRequestId equals r.Id
            orderby h.DurationMs descending, h.StartedAt descending
            select new SlowRequestItemResponse(
                h.ApiRequestId,
                r.Name,
                h.Method,
                h.Url,
                h.DurationMs,
                h.StatusCode,
                h.StartedAt))
            .Take(limit)
            .ToListAsync(cancellationToken);

        return new SlowRequestStatisticsResponse(
            collectionId,
            thresholdMs,
            total,
            slowCount,
            total == 0
                ? 0
                : Math.Round(slowCount * 100.0 / total, 2),
            Math.Round(averageSlowDuration, 2),
            slowest);
    }

    public async Task<PerformanceRegressionResponse> GetPerformanceRegressionsAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        DateTime currentPeriodTo,
        int periodDays = 7,
        double regressionThresholdPercentage = 50,
        CancellationToken cancellationToken = default)
    {
        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        if (periodDays < 1 || periodDays > 90)
            throw new ArgumentException(
                "Period must be between 1 and 90 days.");

        if (regressionThresholdPercentage <= 0 ||
            regressionThresholdPercentage > 1000)
            throw new ArgumentException(
                "Regression threshold must be between 0 and 1000.");

        var collectionExists = await db.Collections.AnyAsync(x =>
            x.Id == collectionId &&
            x.WorkspaceId == workspaceId,
            cancellationToken);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var currentPeriodFrom = currentPeriodTo.AddDays(-periodDays);
        var previousPeriodTo = currentPeriodFrom;
        var previousPeriodFrom = previousPeriodTo.AddDays(-periodDays);

        var histories = await (
            from h in db.RequestHistories.AsNoTracking()
            join r in db.ApiRequests on h.ApiRequestId equals r.Id
            where r.CollectionId == collectionId
               && h.StartedAt >= previousPeriodFrom
               && h.StartedAt <= currentPeriodTo
            select new
            {
                h.ApiRequestId,
                RequestName = r.Name,
                h.Method,
                h.StartedAt,
                h.DurationMs
            })
            .ToListAsync(cancellationToken);

        var currentGroups = histories
            .Where(x => x.StartedAt > currentPeriodFrom &&
                        x.StartedAt <= currentPeriodTo)
            .GroupBy(x => new
            {
                x.ApiRequestId,
                x.RequestName,
                x.Method
            })
            .ToDictionary(
                g => g.Key.ApiRequestId,
                g => new
                {
                    g.Key.RequestName,
                    g.Key.Method,
                    Count = g.LongCount(),
                    Average = g.Average(x => (double)x.DurationMs)
                });

        var previousGroups = histories
            .Where(x => x.StartedAt >= previousPeriodFrom &&
                        x.StartedAt <= previousPeriodTo)
            .GroupBy(x => x.ApiRequestId)
            .ToDictionary(
                g => g.Key,
                g => new
                {
                    Count = g.LongCount(),
                    Average = g.Average(x => (double)x.DurationMs)
                });

        var regressions = new List<PerformanceRegressionItemResponse>();

        foreach (var current in currentGroups)
        {
            if (!previousGroups.TryGetValue(
                    current.Key,
                    out var previous))
                continue;

            if (previous.Count < 5 || current.Value.Count < 5)
                continue;

            if (previous.Average <= 0)
                continue;

            var increasePercentage =
                ((current.Value.Average - previous.Average) /
                 previous.Average) * 100;

            if (increasePercentage < regressionThresholdPercentage)
                continue;

            regressions.Add(new PerformanceRegressionItemResponse(
                current.Key,
                current.Value.RequestName,
                current.Value.Method,
                current.Value.Count,
                previous.Count,
                Math.Round(current.Value.Average, 2),
                Math.Round(previous.Average, 2),
                Math.Round(increasePercentage, 2)));
        }

        return new PerformanceRegressionResponse(
            collectionId,
            currentPeriodFrom,
            currentPeriodTo,
            previousPeriodFrom,
            previousPeriodTo,
            regressionThresholdPercentage,
            regressions
                .OrderByDescending(x => x.IncreasePercentage)
                .ToList());
    }
}
