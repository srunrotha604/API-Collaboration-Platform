export interface CollectionAnalyticsQuery {
  from?: string;
  to?: string;
}

// ── Execution statistics ──────────────────────────────────────────────────

export interface MostExecutedRequestResponse {
  requestId: string;
  requestName: string;
  executionCount: number;
}

export interface CollectionExecutionStatisticsResponse {
  collectionId: string;
  totalExecutions: number;
  successfulExecutions: number;
  failedExecutions: number;
  successRate: number;
  averageDurationMs: number;
  fastestDurationMs: number | null;
  slowestDurationMs: number | null;
  statusCodeDistribution: Record<string, number>;
  methodDistribution: Record<string, number>;
  mostExecutedRequests: MostExecutedRequestResponse[];
}

// ── Time series ───────────────────────────────────────────────────────────

export interface ExecutionTimeSeriesPoint {
  timestamp: string;
  totalExecutions: number;
  successfulExecutions: number;
  failedExecutions: number;
  averageDurationMs: number;
}

export interface ExecutionTimeSeriesResponse {
  interval: string;
  from: string;
  to: string;
  points: ExecutionTimeSeriesPoint[];
}

export interface TimeSeriesQuery {
  from: string;
  to: string;
  interval?: "hour" | "day";
}

// ── Slow requests ─────────────────────────────────────────────────────────

export interface SlowRequestItemResponse {
  requestId: string;
  requestName: string;
  method: string;
  url: string;
  durationMs: number;
  statusCode: number | null;
  startedAt: string;
}

export interface SlowRequestStatisticsResponse {
  collectionId: string;
  thresholdMs: number;
  totalExecutions: number;
  slowExecutions: number;
  slowExecutionPercentage: number;
  averageSlowDurationMs: number;
  slowestRequests: SlowRequestItemResponse[];
}

export interface SlowRequestsQuery extends CollectionAnalyticsQuery {
  thresholdMs?: number;
  limit?: number;
}

// ── Failure analytics ─────────────────────────────────────────────────────

export interface RequestFailureItemResponse {
  requestId: string;
  requestName: string;
  method: string;
  url: string;
  totalExecutions: number;
  failedExecutions: number;
  failureRate: number;
  lastFailedAt: string | null;
  lastErrorMessage: string | null;
  statusCodeDistribution: Record<string, number>;
}

export interface RequestFailureAnalyticsResponse {
  collectionId: string;
  totalExecutions: number;
  failedExecutions: number;
  failureRate: number;
  requests: RequestFailureItemResponse[];
}

export interface FailureAnalyticsQuery extends CollectionAnalyticsQuery {
  limit?: number;
}

// ── Request health ────────────────────────────────────────────────────────

export interface RequestHealthItemResponse {
  requestId: string;
  requestName: string;
  method: string;
  healthScore: number;
  healthStatus: string;
  totalExecutions: number;
  successRate: number;
  averageDurationMs: number;
  failureRate: number;
}

export interface RequestHealthResponse {
  collectionId: string;
  totalRequests: number;
  requests: RequestHealthItemResponse[];
}

// ── Collection health ─────────────────────────────────────────────────────

export interface CollectionHealthResponse {
  collectionId: string;
  healthScore: number;
  healthStatus: string;
  totalExecutions: number;
  successfulExecutions: number;
  failedExecutions: number;
  successRate: number;
  averageDurationMs: number;
}

// ── Latency percentiles ───────────────────────────────────────────────────

export interface ExecutionLatencyPercentilesResponse {
  collectionId: string;
  sampleCount: number;
  p50Ms: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  from: string | null;
  to: string | null;
}

// ── Performance regressions ───────────────────────────────────────────────

export interface PerformanceRegressionItemResponse {
  requestId: string;
  requestName: string;
  method: string;
  currentExecutionCount: number;
  previousExecutionCount: number;
  currentAverageDurationMs: number;
  previousAverageDurationMs: number;
  increasePercentage: number;
}

export interface PerformanceRegressionResponse {
  collectionId: string;
  currentPeriodFrom: string;
  currentPeriodTo: string;
  previousPeriodFrom: string;
  previousPeriodTo: string;
  regressionThresholdPercentage: number;
  regressions: PerformanceRegressionItemResponse[];
}

export interface PerformanceRegressionsQuery {
  currentPeriodTo: string;
  periodDays?: number;
  regressionThresholdPercentage?: number;
}
