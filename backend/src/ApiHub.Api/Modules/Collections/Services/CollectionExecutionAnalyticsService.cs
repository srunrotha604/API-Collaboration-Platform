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

    public async Task<ExecutionLatencyPercentilesResponse> GetLatencyPercentilesAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        DateTime? from,
        DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var collectionExists = await db.Collections.AnyAsync(
            x => x.Id == collectionId &&
                 x.WorkspaceId == workspaceId,
            cancellationToken);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests
                on history.ApiRequestId equals request.Id
            where request.CollectionId == collectionId
            select history;

        if (from.HasValue)
            query = query.Where(x => x.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.StartedAt <= to.Value);

        var durations = await query
            .Select(x => x.DurationMs)
            .OrderBy(x => x)
            .ToListAsync(cancellationToken);

        if (durations.Count == 0)
        {
            return new ExecutionLatencyPercentilesResponse(
                collectionId,
                0,
                null,
                null,
                null,
                from,
                to);
        }

        return new ExecutionLatencyPercentilesResponse(
            collectionId,
            durations.Count,
            CalculatePercentile(durations, 0.50),
            CalculatePercentile(durations, 0.95),
            CalculatePercentile(durations, 0.99),
            from,
            to);
    }

    public async Task<RequestFailureAnalyticsResponse> GetFailureAnalyticsAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        DateTime? from,
        DateTime? to,
        int limit = 20,
        CancellationToken cancellationToken = default)
    {
        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var collectionExists = await db.Collections
            .AnyAsync(
                x => x.Id == collectionId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        limit = Math.Clamp(limit, 1, 100);

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests
                on history.ApiRequestId equals request.Id
            where request.CollectionId == collectionId
            select new
            {
                History = history,
                Request = request
            };

        if (from.HasValue)
            query = query.Where(x => x.History.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.History.StartedAt <= to.Value);

        var totalExecutions = await query.LongCountAsync(cancellationToken);

        var failedExecutions = await query
            .LongCountAsync(
                x => !x.History.IsSuccessful,
                cancellationToken);

        var failureRate = totalExecutions == 0
            ? 0
            : (double)failedExecutions / totalExecutions * 100;

        var failedRecords = await query
            .Where(x => !x.History.IsSuccessful)
            .OrderByDescending(x => x.History.StartedAt)
            .ToListAsync(cancellationToken);

        var requestGroups = failedRecords
            .GroupBy(x => x.Request.Id)
            .Select(group =>
            {
                var latestFailure = group
                    .OrderByDescending(x => x.History.StartedAt)
                    .First();

                var totalForRequest = query
                    .Where(x => x.Request.Id == group.Key)
                    .LongCount();

                var statusCodes = group
                    .Where(x => x.History.StatusCode.HasValue)
                    .GroupBy(x => x.History.StatusCode!.Value)
                    .ToDictionary(
                        x => x.Key,
                        x => (long)x.Count());

                return new
                {
                    RequestId = group.Key,
                    RequestName = latestFailure.Request.Name,
                    Method = latestFailure.Request.Method,
                    Url = latestFailure.Request.Url,
                    TotalExecutions = totalForRequest,
                    FailedExecutions = (long)group.Count(),
                    LastFailedAt = latestFailure.History.StartedAt,
                    LastErrorMessage = latestFailure.History.ErrorMessage,
                    StatusCodeDistribution = statusCodes
                };
            })
            .OrderByDescending(x => x.FailedExecutions)
            .Take(limit)
            .Select(x => new RequestFailureItemResponse(
                x.RequestId,
                x.RequestName,
                x.Method,
                x.Url,
                x.TotalExecutions,
                x.FailedExecutions,
                x.TotalExecutions == 0
                    ? 0
                    : Math.Round((double)x.FailedExecutions / x.TotalExecutions * 100, 2),
                x.LastFailedAt,
                x.LastErrorMessage,
                x.StatusCodeDistribution))
            .ToList();

        return new RequestFailureAnalyticsResponse(
            collectionId,
            totalExecutions,
            failedExecutions,
            Math.Round(failureRate, 2),
            requestGroups);
    }

    public async Task<RequestHealthResponse> GetRequestHealthAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        DateTime? from,
        DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var collectionExists = await db.Collections
            .AnyAsync(
                x => x.Id == collectionId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests
                on history.ApiRequestId equals request.Id
            where request.CollectionId == collectionId
            select new
            {
                Request = request,
                History = history
            };

        if (from.HasValue)
            query = query.Where(x => x.History.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.History.StartedAt <= to.Value);

        var groups = await query
            .GroupBy(x => new
            {
                x.Request.Id,
                x.Request.Name,
                x.Request.Method
            })
            .Select(group => new
            {
                RequestId = group.Key.Id,
                RequestName = group.Key.Name,
                Method = group.Key.Method,
                TotalExecutions = group.LongCount(),
                SuccessfulExecutions = group.LongCount(
                    x => x.History.IsSuccessful),
                AverageDurationMs = group.Average(
                    x => (double)x.History.DurationMs)
            })
            .ToListAsync(cancellationToken);

        var requests = groups.Select(group =>
        {
            var successRate = group.TotalExecutions == 0
                ? 0
                : (double)group.SuccessfulExecutions /
                  group.TotalExecutions * 100;

            var failureRate = 100 - successRate;

            var latencyScore = Math.Clamp(
                (5000 - group.AverageDurationMs) / 4800 * 100,
                0,
                100);

            var healthScore =
                successRate * 0.50 +
                latencyScore * 0.30 +
                (100 - failureRate) * 0.20;

            healthScore = Math.Round(healthScore, 2);

            var healthStatus = healthScore switch
            {
                >= 90 => "Excellent",
                >= 75 => "Good",
                >= 50 => "Warning",
                _ => "Critical"
            };

            return new RequestHealthItemResponse(
                group.RequestId,
                group.RequestName,
                group.Method,
                healthScore,
                healthStatus,
                group.TotalExecutions,
                Math.Round(successRate, 2),
                Math.Round(group.AverageDurationMs, 2),
                Math.Round(failureRate, 2));
        })
        .OrderBy(x => x.HealthScore)
        .ToList();

        return new RequestHealthResponse(
            collectionId,
            requests.Count,
            requests);
    }

    public async Task<CollectionHealthResponse> GetCollectionHealthAsync(
        Guid workspaceId,
        Guid collectionId,
        string userId,
        DateTime? from,
        DateTime? to,
        CancellationToken cancellationToken = default)
    {
        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var collectionExists = await db.Collections
            .AnyAsync(
                x => x.Id == collectionId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        if (!collectionExists)
            throw new KeyNotFoundException("Collection not found.");

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests
                on history.ApiRequestId equals request.Id
            where request.CollectionId == collectionId
            select history;

        if (from.HasValue)
            query = query.Where(x => x.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.StartedAt <= to.Value);

        var totalExecutions = await query.LongCountAsync(cancellationToken);

        var successfulExecutions = await query.LongCountAsync(
            x => x.IsSuccessful,
            cancellationToken);

        var failedExecutions = totalExecutions - successfulExecutions;

        var averageDurationMs = totalExecutions == 0
            ? 0
            : await query.AverageAsync(
                x => (double)x.DurationMs,
                cancellationToken);

        var successRate = totalExecutions == 0
            ? 0
            : (double)successfulExecutions / totalExecutions * 100;

        var latencyScore = totalExecutions == 0
            ? 0
            : Math.Clamp(
                (5000 - averageDurationMs) / 4800 * 100,
                0,
                100);

        var healthScore = totalExecutions == 0
            ? 0
            : successRate * 0.70 + latencyScore * 0.30;

        healthScore = Math.Round(healthScore, 2);

        var healthStatus = totalExecutions == 0
            ? "NoData"
            : healthScore switch
            {
                >= 90 => "Excellent",
                >= 75 => "Good",
                >= 50 => "Warning",
                _ => "Critical"
            };

        return new CollectionHealthResponse(
            collectionId,
            healthScore,
            healthStatus,
            totalExecutions,
            successfulExecutions,
            failedExecutions,
            Math.Round(successRate, 2),
            Math.Round(averageDurationMs, 2));
    }

    private static double CalculatePercentile(
        IReadOnlyList<long> sortedValues,
        double percentile)
    {
        var index = (int)Math.Ceiling(
            percentile * sortedValues.Count) - 1;

        index = Math.Clamp(index, 0, sortedValues.Count - 1);

        return sortedValues[index];
    }
}
