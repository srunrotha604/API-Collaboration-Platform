import type { RequestHistoryResponse } from "@apihub/api-client";

export type SlowDetectionMode = "average" | "fixed";

export interface SlowRequestSettings {
  mode: SlowDetectionMode;
  multiplier: number;
  thresholdMs: number;
}

export interface SlowRequestAnalysis {
  averageDurationMs: number;
  slowThresholdMs: number;
  slowExecutions: RequestHistoryResponse[];
}

export const DEFAULT_SLOW_REQUEST_SETTINGS: SlowRequestSettings = {
  mode: "average",
  multiplier: 2,
  thresholdMs: 1000,
};

export function analyzeSlowRequests(
  items: RequestHistoryResponse[],
  settings: SlowRequestSettings
): SlowRequestAnalysis {
  if (items.length === 0) {
    return { averageDurationMs: 0, slowThresholdMs: 0, slowExecutions: [] };
  }

  const averageDurationMs =
    items.reduce((total, item) => total + item.durationMs, 0) / items.length;

  const slowThresholdMs =
    settings.mode === "fixed"
      ? settings.thresholdMs
      : averageDurationMs * settings.multiplier;

  const slowExecutions = items.filter((item) => item.durationMs > slowThresholdMs);

  return { averageDurationMs, slowThresholdMs, slowExecutions };
}
