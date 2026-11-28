"use client";

import type { RequestHistoryResponse } from "@apihub/api-client";
import { formatDuration, formatDateTime } from "@apihub/utils";
import { compareHistory } from "@/lib/history-comparison";

interface Props {
  older: RequestHistoryResponse;
  newer: RequestHistoryResponse;
  onClose: () => void;
}

export function HistoryComparisonView({ older, newer, onClose }: Props) {
  const comparison = compareHistory(older, newer);

  function diffClass(changed: boolean) {
    return changed ? "hcv__diff--changed" : "hcv__diff--same";
  }

  function signedMs(ms: number) {
    return `${ms > 0 ? "+" : ""}${formatDuration(Math.abs(ms))}`;
  }

  function signedBytes(bytes: number | null) {
    if (bytes === null) return "N/A";
    return `${bytes > 0 ? "+" : ""}${bytes} bytes`;
  }

  return (
    <section className="hcv">
      <div className="hcv__header">
        <h3 className="hcv__title">Execution Comparison</h3>
        <button type="button" className="hcv__close" onClick={onClose}>
          Close
        </button>
      </div>

      <p className="hcv__note">
        Comparing executions from{" "}
        <strong>{formatDateTime(older.startedAt)}</strong> and{" "}
        <strong>{formatDateTime(newer.startedAt)}</strong>.
        Both must be on the current page.
      </p>

      <div className="hcv__table-wrapper">
        <table className="hcv__table">
          <thead>
            <tr>
              <th>Metric</th>
              <th>Older</th>
              <th>Newer</th>
              <th>Difference</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Status code</td>
              <td>{older.statusCode ?? "N/A"}</td>
              <td>{newer.statusCode ?? "N/A"}</td>
              <td className={diffClass(comparison.statusChanged)}>
                {comparison.statusChanged ? "Changed" : "Unchanged"}
              </td>
            </tr>
            <tr>
              <td>Success</td>
              <td>{older.isSuccessful ? "Yes" : "No"}</td>
              <td>{newer.isSuccessful ? "Yes" : "No"}</td>
              <td className={diffClass(comparison.successChanged)}>
                {comparison.successChanged ? "Changed" : "Unchanged"}
              </td>
            </tr>
            <tr>
              <td>Duration</td>
              <td>{formatDuration(older.durationMs)}</td>
              <td>{formatDuration(newer.durationMs)}</td>
              <td className={comparison.durationDifferenceMs !== 0 ? "hcv__diff--changed" : "hcv__diff--same"}>
                {signedMs(comparison.durationDifferenceMs)}
              </td>
            </tr>
            <tr>
              <td>Response size</td>
              <td>{older.responseSizeBytes === null ? "N/A" : `${older.responseSizeBytes} bytes`}</td>
              <td>{newer.responseSizeBytes === null ? "N/A" : `${newer.responseSizeBytes} bytes`}</td>
              <td className={comparison.responseSizeDifferenceBytes !== null && comparison.responseSizeDifferenceBytes !== 0 ? "hcv__diff--changed" : "hcv__diff--same"}>
                {signedBytes(comparison.responseSizeDifferenceBytes)}
              </td>
            </tr>
            <tr>
              <td>Content type</td>
              <td>{older.contentType ?? "N/A"}</td>
              <td>{newer.contentType ?? "N/A"}</td>
              <td className={diffClass(comparison.contentTypeChanged)}>
                {comparison.contentTypeChanged ? "Changed" : "Unchanged"}
              </td>
            </tr>
            <tr>
              <td>Changed headers</td>
              <td colSpan={3} className={comparison.changedHeaders.length > 0 ? "hcv__diff--changed" : "hcv__diff--same"}>
                {comparison.changedHeaders.length
                  ? comparison.changedHeaders.join(", ")
                  : "No changes"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
