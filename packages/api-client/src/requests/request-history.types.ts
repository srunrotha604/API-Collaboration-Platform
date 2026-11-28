export interface RequestHistoryResponse {
  id: string;
  apiRequestId: string;
  userId: string;
  method: string;
  url: string;
  statusCode: number | null;
  durationMs: number;
  isSuccessful: boolean;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string | null;
  reasonPhrase: string | null;
  responseHeaders: Record<string, string[]>;
  contentType: string | null;
  responseSizeBytes: number | null;
  responseBodyTruncated: boolean;
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface RequestHistoryQuery {
  page?: number;
  pageSize?: number;
  method?: string;
  statusCode?: number;
  isSuccessful?: boolean;
  from?: string;
  to?: string;
}

export interface RequestHistoryStatisticsResponse {
  totalExecutions: number;
  successfulExecutions: number;
  failedExecutions: number;
  successRate: number;
  averageDurationMs: number;
  fastestDurationMs: number | null;
  slowestDurationMs: number | null;
  statusCodeDistribution: Record<string, number>;
  methodDistribution: Record<string, number>;
}

export interface RequestHistoryStatisticsQuery {
  from?: string;
  to?: string;
}
