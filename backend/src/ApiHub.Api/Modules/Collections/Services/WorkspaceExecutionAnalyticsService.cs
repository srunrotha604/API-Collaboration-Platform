using ApiHub.Api.Data;
using ApiHub.Api.Modules.Collections.DTOs;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class WorkspaceExecutionAnalyticsService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
{
    public async Task<WorkspaceExecutionAnalyticsResponse> GetOverviewAsync(
        Guid workspaceId,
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

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
            select new
            {
                History = history,
                Collection = collection
            };

        if (from.HasValue)
            query = query.Where(x => x.History.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.History.StartedAt <= to.Value);

        var totalExecutions = await query.LongCountAsync(cancellationToken);

        var successfulExecutions = await query.LongCountAsync(
            x => x.History.IsSuccessful,
            cancellationToken);

        var failedExecutions = totalExecutions - successfulExecutions;

        var averageDurationMs = totalExecutions == 0
            ? 0
            : await query.AverageAsync(
                x => (double)x.History.DurationMs,
                cancellationToken);

        var successRate = totalExecutions == 0
            ? 0
            : (double)successfulExecutions / totalExecutions * 100;

        var collectionGroups = await query
            .GroupBy(x => new
            {
                x.Collection.Id,
                x.Collection.Name
            })
            .Select(group => new
            {
                CollectionId = group.Key.Id,
                CollectionName = group.Key.Name,
                TotalExecutions = group.LongCount(),
                SuccessfulExecutions = group.LongCount(
                    x => x.History.IsSuccessful),
                AverageDurationMs = group.Average(
                    x => (double)x.History.DurationMs)
            })
            .ToListAsync(cancellationToken);

        var collections = collectionGroups
            .Select(x =>
            {
                var failed = x.TotalExecutions - x.SuccessfulExecutions;
                var rate = x.TotalExecutions == 0
                    ? 0
                    : (double)x.SuccessfulExecutions / x.TotalExecutions * 100;

                return new WorkspaceCollectionAnalyticsItem(
                    x.CollectionId,
                    x.CollectionName,
                    x.TotalExecutions,
                    x.SuccessfulExecutions,
                    failed,
                    Math.Round(rate, 2),
                    Math.Round(x.AverageDurationMs, 2));
            })
            .OrderByDescending(x => x.TotalExecutions)
            .Take(10)
            .ToList();

        return new WorkspaceExecutionAnalyticsResponse(
            workspaceId,
            totalExecutions,
            successfulExecutions,
            failedExecutions,
            Math.Round(successRate, 2),
            Math.Round(averageDurationMs, 2),
            collections);
    }

    public async Task<WorkspaceExecutionTimeSeriesResponse> GetTimeSeriesAsync(
        Guid workspaceId,
        string userId,
        DateTime from,
        DateTime to,
        string interval,
        CancellationToken cancellationToken = default)
    {
        if (from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (interval is not ("hour" or "day"))
            throw new ArgumentException(
                "Interval must be either 'hour' or 'day'.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        var fromUtc = from;
        var toUtc = to;

        var histories = await (
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
                  && history.StartedAt >= fromUtc
                  && history.StartedAt <= toUtc
            select new
            {
                history.StartedAt,
                history.IsSuccessful,
                history.DurationMs
            })
            .ToListAsync(cancellationToken);

        var grouped = histories
            .GroupBy(x => interval == "hour"
                ? new DateTime(
                    x.StartedAt.Year,
                    x.StartedAt.Month,
                    x.StartedAt.Day,
                    x.StartedAt.Hour,
                    0,
                    0,
                    DateTimeKind.Utc)
                : new DateTime(
                    x.StartedAt.Year,
                    x.StartedAt.Month,
                    x.StartedAt.Day,
                    0,
                    0,
                    0,
                    DateTimeKind.Utc))
            .ToDictionary(
                group => group.Key,
                group => new WorkspaceExecutionTimeSeriesPoint(
                    group.Key,
                    group.LongCount(),
                    group.LongCount(x => x.IsSuccessful),
                    group.LongCount(x => !x.IsSuccessful),
                    Math.Round(
                        group.Average(x => (double)x.DurationMs),
                        2)));

        var points = new List<WorkspaceExecutionTimeSeriesPoint>();

        var current = interval == "hour"
            ? new DateTime(from.Year, from.Month, from.Day, from.Hour, 0, 0,
                DateTimeKind.Utc)
            : new DateTime(from.Year, from.Month, from.Day, 0, 0, 0,
                DateTimeKind.Utc);

        var end = interval == "hour"
            ? new DateTime(to.Year, to.Month, to.Day, to.Hour, 0, 0,
                DateTimeKind.Utc)
            : new DateTime(to.Year, to.Month, to.Day, 0, 0, 0,
                DateTimeKind.Utc);

        while (current <= end)
        {
            points.Add(grouped.TryGetValue(current, out var point)
                ? point
                : new WorkspaceExecutionTimeSeriesPoint(current, 0, 0, 0, 0));

            current = interval == "hour"
                ? current.AddHours(1)
                : current.AddDays(1);
        }

        return new WorkspaceExecutionTimeSeriesResponse(
            workspaceId,
            interval,
            from,
            to,
            points);
    }

    public async Task<WorkspaceFailureAnalyticsResponse> GetFailureAnalyticsAsync(
        Guid workspaceId,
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

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        limit = Math.Clamp(limit, 1, 100);

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
            select new
            {
                History = history,
                Collection = collection
            };

        if (from.HasValue)
            query = query.Where(x => x.History.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.History.StartedAt <= to.Value);

        var totalExecutions = await query.LongCountAsync(cancellationToken);

        var failedExecutions = await query.LongCountAsync(
            x => !x.History.IsSuccessful,
            cancellationToken);

        var failureRate = totalExecutions == 0
            ? 0
            : (double)failedExecutions / totalExecutions * 100;

        var failedGroups = await query
            .Where(x => !x.History.IsSuccessful)
            .GroupBy(x => new
            {
                x.Collection.Id,
                x.Collection.Name
            })
            .Select(group => new
            {
                CollectionId = group.Key.Id,
                CollectionName = group.Key.Name,
                FailedExecutions = group.LongCount(),
                LastFailedAt = group.Max(x => x.History.StartedAt)
            })
            .OrderByDescending(x => x.FailedExecutions)
            .Take(limit)
            .ToListAsync(cancellationToken);

        var collections = new List<WorkspaceCollectionFailureItem>();

        foreach (var group in failedGroups)
        {
            var collectionQuery = query.Where(
                x => x.Collection.Id == group.CollectionId);

            var collectionTotal = await collectionQuery
                .LongCountAsync(cancellationToken);

            var latestFailure = await collectionQuery
                .Where(x => !x.History.IsSuccessful)
                .OrderByDescending(x => x.History.StartedAt)
                .Select(x => x.History.ErrorMessage)
                .FirstOrDefaultAsync(cancellationToken);

            var collectionFailureRate = collectionTotal == 0
                ? 0
                : (double)group.FailedExecutions / collectionTotal * 100;

            collections.Add(new WorkspaceCollectionFailureItem(
                group.CollectionId,
                group.CollectionName,
                collectionTotal,
                group.FailedExecutions,
                Math.Round(collectionFailureRate, 2),
                group.LastFailedAt,
                latestFailure));
        }

        return new WorkspaceFailureAnalyticsResponse(
            workspaceId,
            totalExecutions,
            failedExecutions,
            Math.Round(failureRate, 2),
            collections);
    }

    public async Task<WorkspacePerformanceRankingResponse> GetPerformanceRankingsAsync(
        Guid workspaceId,
        string userId,
        DateTime? from,
        DateTime? to,
        int limit = 10,
        CancellationToken cancellationToken = default)
    {
        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        limit = Math.Clamp(limit, 1, 100);

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
            select new
            {
                History = history,
                Collection = collection
            };

        if (from.HasValue)
            query = query.Where(x => x.History.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.History.StartedAt <= to.Value);

        var groups = await query
            .GroupBy(x => new
            {
                x.Collection.Id,
                x.Collection.Name
            })
            .Select(group => new
            {
                CollectionId = group.Key.Id,
                CollectionName = group.Key.Name,
                TotalExecutions = group.LongCount(),
                SuccessfulExecutions = group.LongCount(
                    x => x.History.IsSuccessful),
                AverageDurationMs = group.Average(
                    x => (double)x.History.DurationMs)
            })
            .ToListAsync(cancellationToken);

        var rankings = groups.Select(group =>
        {
            var successRate = group.TotalExecutions == 0
                ? 0
                : (double)group.SuccessfulExecutions /
                  group.TotalExecutions * 100;

            return new WorkspacePerformanceRankingItem(
                group.CollectionId,
                group.CollectionName,
                group.TotalExecutions,
                Math.Round(group.AverageDurationMs, 2),
                Math.Round(successRate, 2),
                Math.Round(100 - successRate, 2));
        }).ToList();

        return new WorkspacePerformanceRankingResponse(
            workspaceId,
            rankings
                .OrderByDescending(x => x.TotalExecutions)
                .Take(limit)
                .ToList(),
            rankings
                .OrderBy(x => x.AverageDurationMs)
                .Take(limit)
                .ToList(),
            rankings
                .Where(x => x.TotalExecutions >= 5)
                .OrderBy(x => x.SuccessRate)
                .Take(limit)
                .ToList());
    }

    public async Task<WorkspaceRequestUsageResponse> GetRequestUsageAsync(
        Guid workspaceId,
        string userId,
        DateTime? from,
        DateTime? to,
        int limit = 10,
        CancellationToken cancellationToken = default)
    {
        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        limit = Math.Clamp(limit, 1, 100);

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
            select new
            {
                History = history,
                Request = request,
                Collection = collection
            };

        if (from.HasValue)
            query = query.Where(x => x.History.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.History.StartedAt <= to.Value);

        var totalExecutions = await query.LongCountAsync(cancellationToken);

        var groups = await query
            .GroupBy(x => new
            {
                RequestId = x.Request.Id,
                RequestName = x.Request.Name,
                Method = x.Request.Method,
                Url = x.Request.Url,
                CollectionId = x.Collection.Id,
                CollectionName = x.Collection.Name
            })
            .Select(group => new
            {
                group.Key.RequestId,
                group.Key.RequestName,
                group.Key.Method,
                group.Key.Url,
                group.Key.CollectionId,
                group.Key.CollectionName,
                TotalExecutions = group.LongCount(),
                FailedExecutions = group.LongCount(
                    x => !x.History.IsSuccessful)
            })
            .ToListAsync(cancellationToken);

        var items = groups.Select(x => new WorkspaceRequestUsageItem(
            x.RequestId,
            x.RequestName,
            x.Method,
            x.Url,
            x.CollectionId,
            x.CollectionName,
            x.TotalExecutions,
            x.FailedExecutions,
            Math.Round(
                (double)x.FailedExecutions / x.TotalExecutions * 100,
                2)))
            .ToList();

        return new WorkspaceRequestUsageResponse(
            workspaceId,
            totalExecutions,
            items
                .OrderByDescending(x => x.TotalExecutions)
                .Take(limit)
                .ToList(),
            items
                .OrderBy(x => x.TotalExecutions)
                .Take(limit)
                .ToList(),
            items
                .Where(x => x.FailedExecutions > 0)
                .OrderByDescending(x => x.FailedExecutions)
                .Take(limit)
                .ToList());
    }

    public async Task<WorkspaceLatencyAnalyticsResponse> GetLatencyAnalyticsAsync(
        Guid workspaceId,
        string userId,
        DateTime? from,
        DateTime? to,
        int limit = 10,
        CancellationToken cancellationToken = default)
    {
        if (from.HasValue && to.HasValue && from > to)
            throw new ArgumentException(
                "The start date cannot be later than the end date.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        limit = Math.Clamp(limit, 1, 100);

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
            select new
            {
                history.StartedAt,
                history.DurationMs,
                collection.Id,
                collection.Name
            };

        if (from.HasValue)
            query = query.Where(x => x.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.StartedAt <= to.Value);

        var records = await query.ToListAsync(cancellationToken);

        var durations = records
            .Select(x => x.DurationMs)
            .OrderBy(x => x)
            .ToList();

        if (durations.Count == 0)
        {
            return new WorkspaceLatencyAnalyticsResponse(
                workspaceId,
                0,
                null,
                null,
                null,
                null,
                []);
        }

        var collectionGroups = records
            .GroupBy(x => new { x.Id, x.Name })
            .Select(group =>
            {
                var values = group
                    .Select(x => x.DurationMs)
                    .OrderBy(x => x)
                    .ToList();

                return new WorkspaceCollectionLatencyItem(
                    group.Key.Id,
                    group.Key.Name,
                    values.Count,
                    Math.Round(values.Average(), 2),
                    CalculatePercentile(values, 0.95));
            })
            .OrderByDescending(x => x.P95Ms)
            .Take(limit)
            .ToList();

        return new WorkspaceLatencyAnalyticsResponse(
            workspaceId,
            durations.Count,
            CalculatePercentile(durations, 0.50),
            CalculatePercentile(durations, 0.95),
            CalculatePercentile(durations, 0.99),
            Math.Round(durations.Average(), 2),
            collectionGroups);
    }

    public async Task<WorkspaceHealthResponse> GetHealthAsync(
        Guid workspaceId,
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

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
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

        return new WorkspaceHealthResponse(
            workspaceId,
            healthScore,
            healthStatus,
            totalExecutions,
            successfulExecutions,
            failedExecutions,
            Math.Round(successRate, 2),
            Math.Round(averageDurationMs, 2));
    }

    public async Task<WorkspacePerformanceRegressionResponse> GetPerformanceRegressionAsync(
        Guid workspaceId,
        string userId,
        DateTime currentPeriodTo,
        int periodDays = 7,
        double thresholdPercentage = 50,
        CancellationToken cancellationToken = default)
    {
        if (periodDays < 1 || periodDays > 90)
            throw new ArgumentException(
                "Period days must be between 1 and 90.");

        if (thresholdPercentage <= 0 || thresholdPercentage > 1000)
            throw new ArgumentException(
                "Threshold must be greater than 0 and at most 1000.");

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        var currentPeriodFrom = currentPeriodTo.AddDays(-periodDays);
        var previousPeriodTo = currentPeriodFrom;
        var previousPeriodFrom = previousPeriodTo.AddDays(-periodDays);

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
            select history;

        var previous = await query
            .Where(x =>
                x.StartedAt >= previousPeriodFrom &&
                x.StartedAt < previousPeriodTo)
            .Select(x => new { x.DurationMs, x.IsSuccessful })
            .ToListAsync(cancellationToken);

        var current = await query
            .Where(x =>
                x.StartedAt >= currentPeriodFrom &&
                x.StartedAt <= currentPeriodTo)
            .Select(x => new { x.DurationMs, x.IsSuccessful })
            .ToListAsync(cancellationToken);

        var previousAverage = previous.Count == 0
            ? 0
            : previous.Average(x => (double)x.DurationMs);

        var currentAverage = current.Count == 0
            ? 0
            : current.Average(x => (double)x.DurationMs);

        var previousSuccessRate = previous.Count == 0
            ? 0
            : (double)previous.Count(x => x.IsSuccessful) /
              previous.Count * 100;

        var currentSuccessRate = current.Count == 0
            ? 0
            : (double)current.Count(x => x.IsSuccessful) /
              current.Count * 100;

        var latencyIncrease = previousAverage <= 0
            ? 0
            : (currentAverage - previousAverage) /
              previousAverage * 100;

        var volumeChange = previous.Count == 0
            ? 0
            : (double)(current.Count - previous.Count) /
              previous.Count * 100;

        var successRateChange = currentSuccessRate - previousSuccessRate;

        var hasEnoughData = previous.Count >= 5 && current.Count >= 5;

        var isRegression = hasEnoughData &&
            (latencyIncrease >= thresholdPercentage ||
             successRateChange <= -5);

        return new WorkspacePerformanceRegressionResponse(
            workspaceId,
            currentPeriodFrom,
            currentPeriodTo,
            previousPeriodFrom,
            previousPeriodTo,
            thresholdPercentage,
            Math.Round(currentAverage, 2),
            Math.Round(previousAverage, 2),
            Math.Round(latencyIncrease, 2),
            Math.Round(currentSuccessRate, 2),
            Math.Round(previousSuccessRate, 2),
            Math.Round(successRateChange, 2),
            current.Count,
            previous.Count,
            Math.Round(volumeChange, 2),
            isRegression);
    }

    public async Task<WorkspaceAnalyticsDashboardResponse> GetDashboardAsync(
        Guid workspaceId,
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

        var workspaceExists = await db.Workspaces
            .AnyAsync(x => x.Id == workspaceId, cancellationToken);

        if (!workspaceExists)
            throw new KeyNotFoundException("Workspace not found.");

        var query =
            from history in db.RequestHistories.AsNoTracking()
            join request in db.ApiRequests.AsNoTracking()
                on history.ApiRequestId equals request.Id
            join collection in db.Collections.AsNoTracking()
                on request.CollectionId equals collection.Id
            where collection.WorkspaceId == workspaceId
            select new
            {
                History = history,
                Request = request,
                Collection = collection
            };

        if (from.HasValue)
            query = query.Where(x => x.History.StartedAt >= from.Value);

        if (to.HasValue)
            query = query.Where(x => x.History.StartedAt <= to.Value);

        var totalExecutions = await query.LongCountAsync(cancellationToken);

        var successfulExecutions = await query.LongCountAsync(
            x => x.History.IsSuccessful,
            cancellationToken);

        var failedExecutions = totalExecutions - successfulExecutions;

        var averageDurationMs = totalExecutions == 0
            ? 0
            : await query.AverageAsync(
                x => (double)x.History.DurationMs,
                cancellationToken);

        var successRate = totalExecutions == 0
            ? 0
            : (double)successfulExecutions / totalExecutions * 100;

        var failureRate = 100 - successRate;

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

        var collectionGroups = await query
            .GroupBy(x => new
            {
                x.Collection.Id,
                x.Collection.Name
            })
            .Select(group => new
            {
                CollectionId = group.Key.Id,
                CollectionName = group.Key.Name,
                TotalExecutions = group.LongCount(),
                SuccessfulExecutions = group.LongCount(
                    x => x.History.IsSuccessful),
                AverageDurationMs = group.Average(
                    x => (double)x.History.DurationMs)
            })
            .ToListAsync(cancellationToken);

        var topCollections = collectionGroups
            .Select(x =>
            {
                var failed = x.TotalExecutions - x.SuccessfulExecutions;
                var rate = x.TotalExecutions == 0
                    ? 0
                    : (double)x.SuccessfulExecutions / x.TotalExecutions * 100;

                return new WorkspaceCollectionAnalyticsItem(
                    x.CollectionId,
                    x.CollectionName,
                    x.TotalExecutions,
                    x.SuccessfulExecutions,
                    failed,
                    Math.Round(rate, 2),
                    Math.Round(x.AverageDurationMs, 2));
            })
            .OrderByDescending(x => x.TotalExecutions)
            .Take(5)
            .ToList();

        var requestGroups = await query
            .GroupBy(x => new
            {
                RequestId = x.Request.Id,
                RequestName = x.Request.Name,
                Method = x.Request.Method,
                Url = x.Request.Url,
                CollectionId = x.Collection.Id,
                CollectionName = x.Collection.Name
            })
            .Select(group => new
            {
                group.Key.RequestId,
                group.Key.RequestName,
                group.Key.Method,
                group.Key.Url,
                group.Key.CollectionId,
                group.Key.CollectionName,
                TotalExecutions = group.LongCount(),
                FailedExecutions = group.LongCount(
                    x => !x.History.IsSuccessful)
            })
            .OrderByDescending(x => x.TotalExecutions)
            .Take(5)
            .ToListAsync(cancellationToken);

        var mostExecutedRequests = requestGroups
            .Select(x => new WorkspaceRequestUsageItem(
                x.RequestId,
                x.RequestName,
                x.Method,
                x.Url,
                x.CollectionId,
                x.CollectionName,
                x.TotalExecutions,
                x.FailedExecutions,
                x.TotalExecutions == 0
                    ? 0
                    : Math.Round(
                        (double)x.FailedExecutions / x.TotalExecutions * 100,
                        2)))
            .ToList();

        return new WorkspaceAnalyticsDashboardResponse(
            workspaceId,
            DateTime.UtcNow,
            totalExecutions,
            successfulExecutions,
            failedExecutions,
            Math.Round(successRate, 2),
            Math.Round(failureRate, 2),
            Math.Round(averageDurationMs, 2),
            healthScore,
            healthStatus,
            topCollections,
            mostExecutedRequests);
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
