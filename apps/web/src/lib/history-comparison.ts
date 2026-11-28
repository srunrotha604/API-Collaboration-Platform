import type { RequestHistoryResponse } from "@apihub/api-client";

export interface HistoryComparison {
  statusChanged: boolean;
  successChanged: boolean;
  durationDifferenceMs: number;
  responseSizeDifferenceBytes: number | null;
  contentTypeChanged: boolean;
  changedHeaders: string[];
}

export function compareHistory(
  older: RequestHistoryResponse,
  newer: RequestHistoryResponse
): HistoryComparison {
  const olderHeaders = older.responseHeaders ?? {};
  const newerHeaders = newer.responseHeaders ?? {};

  const allHeaderNames = new Set([
    ...Object.keys(olderHeaders).map((k) => k.toLowerCase()),
    ...Object.keys(newerHeaders).map((k) => k.toLowerCase()),
  ]);

  const changedHeaders = [...allHeaderNames].filter((name) => {
    const oldValue =
      olderHeaders[name] ??
      olderHeaders[Object.keys(olderHeaders).find((k) => k.toLowerCase() === name) ?? ""] ??
      [];
    const newValue =
      newerHeaders[name] ??
      newerHeaders[Object.keys(newerHeaders).find((k) => k.toLowerCase() === name) ?? ""] ??
      [];
    return JSON.stringify(oldValue) !== JSON.stringify(newValue);
  });

  return {
    statusChanged: older.statusCode !== newer.statusCode,
    successChanged: older.isSuccessful !== newer.isSuccessful,
    durationDifferenceMs: newer.durationMs - older.durationMs,
    responseSizeDifferenceBytes:
      older.responseSizeBytes === null || newer.responseSizeBytes === null
        ? null
        : newer.responseSizeBytes - older.responseSizeBytes,
    contentTypeChanged: older.contentType !== newer.contentType,
    changedHeaders,
  };
}
