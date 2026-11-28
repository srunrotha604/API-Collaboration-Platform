import type { ApiClient } from "../client";
import type {
  CollectionAnalyticsQuery,
  CollectionExecutionStatisticsResponse,
  CollectionHealthResponse,
  ExecutionLatencyPercentilesResponse,
  ExecutionTimeSeriesResponse,
  FailureAnalyticsQuery,
  PerformanceRegressionResponse,
  PerformanceRegressionsQuery,
  RequestFailureAnalyticsResponse,
  RequestHealthResponse,
  SlowRequestStatisticsResponse,
  SlowRequestsQuery,
  TimeSeriesQuery,
} from "./collection-analytics.types";

export class CollectionAnalyticsService {
  constructor(private readonly api: ApiClient) {}

  private base(workspaceId: string, collectionId: string): string {
    return `/api/v1/workspaces/${workspaceId}/collections/${collectionId}/analytics`;
  }

  private buildDateParams(query: CollectionAnalyticsQuery): URLSearchParams {
    const params = new URLSearchParams();
    if (query.from) params.set("from", query.from);
    if (query.to) params.set("to", query.to);
    return params;
  }

  getExecutionStatistics(
    workspaceId: string,
    collectionId: string,
    query: CollectionAnalyticsQuery = {}
  ): Promise<CollectionExecutionStatisticsResponse> {
    const params = this.buildDateParams(query);
    const qs = params.toString();
    const url = `${this.base(workspaceId, collectionId)}/execution-statistics${qs ? `?${qs}` : ""}`;
    return this.api.get<CollectionExecutionStatisticsResponse>(url);
  }

  getTimeSeries(
    workspaceId: string,
    collectionId: string,
    query: TimeSeriesQuery
  ): Promise<ExecutionTimeSeriesResponse> {
    const params = new URLSearchParams({ from: query.from, to: query.to });
    if (query.interval) params.set("interval", query.interval);
    return this.api.get<ExecutionTimeSeriesResponse>(
      `${this.base(workspaceId, collectionId)}/execution-time-series?${params}`
    );
  }

  getSlowRequests(
    workspaceId: string,
    collectionId: string,
    query: SlowRequestsQuery = {}
  ): Promise<SlowRequestStatisticsResponse> {
    const params = this.buildDateParams(query);
    if (query.thresholdMs !== undefined) params.set("thresholdMs", String(query.thresholdMs));
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    const qs = params.toString();
    return this.api.get<SlowRequestStatisticsResponse>(
      `${this.base(workspaceId, collectionId)}/slow-requests${qs ? `?${qs}` : ""}`
    );
  }

  getFailureAnalytics(
    workspaceId: string,
    collectionId: string,
    query: FailureAnalyticsQuery = {}
  ): Promise<RequestFailureAnalyticsResponse> {
    const params = this.buildDateParams(query);
    if (query.limit !== undefined) params.set("limit", String(query.limit));
    const qs = params.toString();
    return this.api.get<RequestFailureAnalyticsResponse>(
      `${this.base(workspaceId, collectionId)}/failures${qs ? `?${qs}` : ""}`
    );
  }

  getRequestHealth(
    workspaceId: string,
    collectionId: string,
    query: CollectionAnalyticsQuery = {}
  ): Promise<RequestHealthResponse> {
    const params = this.buildDateParams(query);
    const qs = params.toString();
    return this.api.get<RequestHealthResponse>(
      `${this.base(workspaceId, collectionId)}/request-health${qs ? `?${qs}` : ""}`
    );
  }

  getCollectionHealth(
    workspaceId: string,
    collectionId: string,
    query: CollectionAnalyticsQuery = {}
  ): Promise<CollectionHealthResponse> {
    const params = this.buildDateParams(query);
    const qs = params.toString();
    return this.api.get<CollectionHealthResponse>(
      `${this.base(workspaceId, collectionId)}/health${qs ? `?${qs}` : ""}`
    );
  }

  getLatencyPercentiles(
    workspaceId: string,
    collectionId: string,
    query: CollectionAnalyticsQuery = {}
  ): Promise<ExecutionLatencyPercentilesResponse> {
    const params = this.buildDateParams(query);
    const qs = params.toString();
    return this.api.get<ExecutionLatencyPercentilesResponse>(
      `${this.base(workspaceId, collectionId)}/latency-percentiles${qs ? `?${qs}` : ""}`
    );
  }

  getPerformanceRegressions(
    workspaceId: string,
    collectionId: string,
    query: PerformanceRegressionsQuery
  ): Promise<PerformanceRegressionResponse> {
    const params = new URLSearchParams({ currentPeriodTo: query.currentPeriodTo });
    if (query.periodDays !== undefined) params.set("periodDays", String(query.periodDays));
    if (query.regressionThresholdPercentage !== undefined) {
      params.set("regressionThresholdPercentage", String(query.regressionThresholdPercentage));
    }
    return this.api.get<PerformanceRegressionResponse>(
      `${this.base(workspaceId, collectionId)}/performance-regressions?${params}`
    );
  }
}
