"use client";

import "./RequestHistoryPanel.css";
import { useCallback, useEffect, useState } from "react";
import { requestHistoryService } from "@/lib/api";
import { formatDuration, formatDateTime, timeAgo, getHttpStatusLabel } from "@apihub/utils";
import { HistoryComparisonView } from "./HistoryComparisonView";
import {
  downloadBlob,
  downloadHistoryFile,
  exportHistoryCsv,
  exportHistoryJson,
} from "@/lib/history-export";
import { ConfirmDialog } from "@apihub/ui";
import { HistoryTimeline } from "./HistoryTimeline";
import { HistoryDurationChart } from "./HistoryDurationChart";
import { SlowRequestPanel } from "./SlowRequestPanel";
import type {
  RequestHistoryResponse,
  PagedResponse,
  RequestHistoryQuery,
  RequestHistoryStatisticsResponse,
} from "@apihub/api-client";

interface RequestHistoryPanelProps {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  refreshKey?: number;
}

const PAGE_SIZE = 10;

export function RequestHistoryPanel({
  workspaceId,
  collectionId,
  requestId,
  refreshKey = 0,
}: RequestHistoryPanelProps) {
  const [history, setHistory] = useState<PagedResponse<RequestHistoryResponse> | null>(null);
  const [statistics, setStatistics] = useState<RequestHistoryStatisticsResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [selectedForComparison, setSelectedForComparison] = useState<string[]>([]);
  const [showComparison, setShowComparison] = useState(false);
  const [filters, setFilters] = useState<RequestHistoryQuery>({
    method: "",
    statusCode: undefined,
    isSuccessful: undefined,
    from: "",
    to: "",
  });

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const from = filters.from ? `${filters.from}T00:00:00.000Z` : undefined;
      const to = filters.to ? `${filters.to}T23:59:59.999Z` : undefined;

      const [historyResult, statisticsResult] = await Promise.all([
        requestHistoryService.list(workspaceId, collectionId, requestId, {
          ...filters,
          from,
          to,
          page,
          pageSize: PAGE_SIZE,
        }),
        requestHistoryService.getStatistics(workspaceId, collectionId, requestId, {
          from,
          to,
        }),
      ]);

      setHistory(historyResult);
      setStatistics(statisticsResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load request history.");
    } finally {
      setLoading(false);
    }
  }, [workspaceId, collectionId, requestId, page, filters]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory, refreshKey]);

  function toggleExpanded(id: string) {
    setExpandedId((current) => (current === id ? null : id));
  }

  async function handleDelete(historyId: string) {
    setDeleteConfirmId(null);
    setDeletingId(historyId);
    setActionError(null);

    try {
      await requestHistoryService.deleteOne(workspaceId, collectionId, requestId, historyId);

      if (history?.items.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await loadHistory();
      }

      setExpandedId(null);
      setSelectedForComparison((current) => current.filter((id) => id !== historyId));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete history entry.");
    } finally {
      setDeletingId(null);
    }
  }

  function toggleComparisonSelection(historyId: string) {
    setSelectedForComparison((current) => {
      if (current.includes(historyId)) {
        return current.filter((id) => id !== historyId);
      }
      if (current.length >= 2) {
        return [current[1], historyId];
      }
      return [...current, historyId];
    });
    setShowComparison(false);
  }

  async function handleClearHistory() {
    setClearing(true);
    setActionError(null);

    try {
      await requestHistoryService.clear(workspaceId, collectionId, requestId);
      setPage(1);
      setExpandedId(null);
      setConfirmClear(false);
      await loadHistory();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to clear history.");
    } finally {
      setClearing(false);
    }
  }

  async function handleExportJson() {
    if (!history?.totalCount) return;
    setExportMessage("Exporting…");
    try {
      const activeFilters = {
        method: filters.method || undefined,
        statusCode: filters.statusCode,
        isSuccessful: filters.isSuccessful,
        from: filters.from ? `${filters.from}T00:00:00.000Z` : undefined,
        to: filters.to ? `${filters.to}T23:59:59.999Z` : undefined,
      };
      const blob = await requestHistoryService.exportJsonBlob(
        workspaceId, collectionId, requestId, activeFilters
      );
      downloadBlob(blob, `apihub-history-${requestId}.json`);
      setExportMessage(`Downloaded JSON (up to 5000 records with active filters)`);
      setTimeout(() => setExportMessage(null), 4000);
    } catch {
      // Fallback to client-side page export if server-side fails
      try {
        const filename = await downloadHistoryFile(
          exportHistoryJson(history?.items ?? []),
          `apihub-history-${requestId}.json`,
          "application/json"
        );
        setExportMessage(`Downloaded current page: ${filename}`);
        setTimeout(() => setExportMessage(null), 4000);
      } catch (err2) {
        setExportMessage(err2 instanceof Error ? err2.message : "Export failed.");
        setTimeout(() => setExportMessage(null), 4000);
      }
    }
  }

  async function handleExportCsv() {
    if (!history?.totalCount) return;
    setExportMessage("Exporting…");
    try {
      const activeFilters = {
        method: filters.method || undefined,
        statusCode: filters.statusCode,
        isSuccessful: filters.isSuccessful,
        from: filters.from ? `${filters.from}T00:00:00.000Z` : undefined,
        to: filters.to ? `${filters.to}T23:59:59.999Z` : undefined,
      };
      const blob = await requestHistoryService.exportCsvBlob(
        workspaceId, collectionId, requestId, activeFilters
      );
      downloadBlob(blob, `apihub-history-${requestId}.csv`);
      setExportMessage(`Downloaded CSV (up to 5000 records with active filters)`);
      setTimeout(() => setExportMessage(null), 4000);
    } catch {
      // Fallback to client-side page export if server-side fails
      try {
        const filename = await downloadHistoryFile(
          exportHistoryCsv(history?.items ?? []),
          `apihub-history-${requestId}.csv`,
          "text/csv"
        );
        setExportMessage(`Downloaded current page: ${filename}`);
        setTimeout(() => setExportMessage(null), 4000);
      } catch (err2) {
        setExportMessage(err2 instanceof Error ? err2.message : "Export failed.");
        setTimeout(() => setExportMessage(null), 4000);
      }
    }
  }

  return (
    <section className="rhp">
      <div className="rhp__header">
        <div>
          <h3 className="rhp__title">Execution History</h3>
          <span className="rhp__count">{history?.totalCount ?? 0} executions</span>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            disabled={clearing || loading || !history || history.totalCount === 0}
          >
            Clear history
          </button>
          <button
            type="button"
            className="rhp__refresh-btn"
            onClick={() => void loadHistory()}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      {confirmClear && (
        <div className="history-clear-confirm">
          <p>
            Are you sure you want to delete all execution history for this request?
            This action cannot be undone.
          </p>
          <button type="button" onClick={() => void handleClearHistory()} disabled={clearing}>
            {clearing ? "Clearing..." : "Confirm clear"}
          </button>
          <button type="button" onClick={() => setConfirmClear(false)} disabled={clearing}>
            Cancel
          </button>
        </div>
      )}

      {actionError && <p className="history-error">{actionError}</p>}

      <div className="history-filters">
        <select
          value={filters.method ?? ""}
          onChange={(event) => {
            setPage(1);
            setFilters((current) => ({ ...current, method: event.target.value }));
          }}
        >
          <option value="">All methods</option>
          <option value="GET">GET</option>
          <option value="POST">POST</option>
          <option value="PUT">PUT</option>
          <option value="PATCH">PATCH</option>
          <option value="DELETE">DELETE</option>
          <option value="HEAD">HEAD</option>
          <option value="OPTIONS">OPTIONS</option>
        </select>

        <select
          value={filters.isSuccessful === undefined ? "" : String(filters.isSuccessful)}
          onChange={(event) => {
            setPage(1);
            setFilters((current) => ({
              ...current,
              isSuccessful:
                event.target.value === "" ? undefined : event.target.value === "true",
            }));
          }}
        >
          <option value="">All results</option>
          <option value="true">Successful</option>
          <option value="false">Failed</option>
        </select>

        <input
          type="number"
          placeholder="Status code"
          value={filters.statusCode ?? ""}
          onChange={(event) => {
            setPage(1);
            setFilters((current) => ({
              ...current,
              statusCode: event.target.value === "" ? undefined : Number(event.target.value),
            }));
          }}
        />

        <input
          type="date"
          value={filters.from ?? ""}
          onChange={(event) => {
            setPage(1);
            setFilters((current) => ({ ...current, from: event.target.value }));
          }}
        />

        <input
          type="date"
          value={filters.to ?? ""}
          onChange={(event) => {
            setPage(1);
            setFilters((current) => ({ ...current, to: event.target.value }));
          }}
        />

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setFilters({});
          }}
        >
          Clear filters
        </button>
      </div>

      {(() => {
        const selectedEntries = history?.items.filter((item) =>
          selectedForComparison.includes(item.id)
        ) ?? [];

        return (
          <>
            <div className="history-compare-toolbar">
              <button
                type="button"
                disabled={selectedEntries.length !== 2}
                onClick={() => setShowComparison(true)}
              >
                Compare selected ({selectedForComparison.length}/2)
              </button>
              {selectedForComparison.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedForComparison([]);
                    setShowComparison(false);
                  }}
                >
                  Clear selection
                </button>
              )}
            </div>

            {showComparison && selectedEntries.length === 2 && (
              <HistoryComparisonView
                older={selectedEntries[0]}
                newer={selectedEntries[1]}
                onClose={() => setShowComparison(false)}
              />
            )}
          </>
        );
      })()}

      {deleteConfirmId && (
        <ConfirmDialog
          title="Delete execution"
          description="Delete this history entry? This cannot be undone."
          confirmLabel="Delete"
          destructive
          onConfirm={() => void handleDelete(deleteConfirmId)}
          onCancel={() => setDeleteConfirmId(null)}
        />
      )}

      {statistics && (
        <div className="history-statistics">
          <div className="history-stat-card">
            <span>Total executions</span>
            <strong>{statistics.totalExecutions}</strong>
          </div>
          <div className="history-stat-card">
            <span>Success rate</span>
            <strong>{statistics.successRate.toFixed(1)}%</strong>
          </div>
          <div className="history-stat-card">
            <span>Successful</span>
            <strong>{statistics.successfulExecutions}</strong>
          </div>
          <div className="history-stat-card">
            <span>Failed</span>
            <strong>{statistics.failedExecutions}</strong>
          </div>
          <div className="history-stat-card">
            <span>Average duration</span>
            <strong>{statistics.averageDurationMs.toFixed(1)} ms</strong>
          </div>
        </div>
      )}

      {statistics && (
        <details className="history-statistics-details">
          <summary>More statistics</summary>

          <div>
            <strong>Fastest:</strong>{" "}
            {statistics.fastestDurationMs === null ? "N/A" : `${statistics.fastestDurationMs} ms`}
          </div>

          <div>
            <strong>Slowest:</strong>{" "}
            {statistics.slowestDurationMs === null ? "N/A" : `${statistics.slowestDurationMs} ms`}
          </div>

          <h4>Status code distribution</h4>

          {Object.entries(statistics.statusCodeDistribution).map(([status, count]) => (
            <div key={status}>{status}: {count}</div>
          ))}

          <h4>HTTP method distribution</h4>

          {Object.entries(statistics.methodDistribution).map(([method, count]) => (
            <div key={method}>{method}: {count}</div>
          ))}
        </details>
      )}

      <HistoryTimeline items={history?.items ?? []} />
      <HistoryDurationChart items={history?.items ?? []} />
      <SlowRequestPanel items={history?.items ?? []} />

      {loading && <p className="rhp__message">Loading history…</p>}

      {error && <p className="rhp__error">{error}</p>}

      {!loading && !error && history?.items.length === 0 && (
        <p className="rhp__message">
          No executions yet. Send this request to create your first history entry.
        </p>
      )}

      {!loading && history?.items.map((item) => (
        <HistoryItem
          key={item.id}
          item={item}
          expanded={expandedId === item.id}
          onToggle={() => toggleExpanded(item.id)}
          onDeleteRequest={() => setDeleteConfirmId(item.id)}
          deleting={deletingId === item.id}
          selectedForComparison={selectedForComparison.includes(item.id)}
          onCompareSelect={() => toggleComparisonSelection(item.id)}
        />
      ))}

      <div className="history-export-actions">
        <button
          type="button"
          disabled={!history?.totalCount}
          onClick={() => void handleExportJson()}
        >
          Export JSON
        </button>
        <button
          type="button"
          disabled={!history?.totalCount}
          onClick={() => void handleExportCsv()}
        >
          Export CSV
        </button>
        {exportMessage && (
          <span className="history-export-message">{exportMessage}</span>
        )}
      </div>

      {history && history.totalPages > 1 && (
        <div className="rhp__pagination">
          <button
            type="button"
            className="rhp__page-btn"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </button>
          <span className="rhp__page-info">
            Page {history.page} of {history.totalPages}
          </span>
          <button
            type="button"
            className="rhp__page-btn"
            disabled={page >= history.totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}

interface HistoryItemProps {
  item: RequestHistoryResponse;
  expanded: boolean;
  onToggle: () => void;
  onDeleteRequest: () => void;
  deleting: boolean;
  selectedForComparison: boolean;
  onCompareSelect: () => void;
}

function HistoryItem({ item, expanded, onToggle, onDeleteRequest, deleting, selectedForComparison, onCompareSelect }: HistoryItemProps) {
  return (
    <article className="rhp__item">
      <button type="button" className="rhp__item-summary" onClick={onToggle}>
        <div className="rhp__item-main">
          <span
            className={`history-status ${
              item.statusCode === null
                ? "no-response"
                : item.statusCode >= 200 && item.statusCode < 300
                  ? "success"
                  : item.statusCode >= 400
                    ? "failure"
                    : "other"
            }`}
          >
            {item.statusCode ?? "ERR"}
          </span>
          <span className="history-status-label">
            {getHttpStatusLabel(item.statusCode)}
          </span>
          <span className="rhp__method">{item.method}</span>
          <span className="rhp__url">{item.url}</span>
        </div>
        <div className="rhp__item-meta">
          <span>{formatDuration(item.durationMs)}</span>
          <span title={formatDateTime(item.startedAt)}>{timeAgo(item.startedAt)}</span>
          <span className="rhp__toggle-icon">{expanded ? "−" : "+"}</span>
        </div>
      </button>

      {expanded && (
        <div className="history-item-details">
          <div className="history-detail-grid">
            <div>
              <span>Execution ID</span>
              <code>{item.id}</code>
            </div>
            <div>
              <span>Request ID</span>
              <code>{item.apiRequestId}</code>
            </div>
            <div>
              <span>Executed by</span>
              <code>{item.userId}</code>
            </div>
            <div>
              <span>HTTP status</span>
              <strong>{item.statusCode ?? "No response"}</strong>
            </div>
            <div>
              <span>Duration</span>
              <strong>{formatDuration(item.durationMs)}</strong>
            </div>
            <div>
              <span>Response size</span>
              <strong>
                {item.responseSizeBytes === null
                  ? "Unknown"
                  : `${item.responseSizeBytes} bytes`}
              </strong>
            </div>
          </div>

          {item.errorMessage && (
            <div className="history-error">{item.errorMessage}</div>
          )}

          <div className="history-header-section">
            <h4>Response Headers</h4>
            <pre>{JSON.stringify(item.responseHeaders, null, 2)}</pre>
          </div>

          {item.responseBodyTruncated && (
            <p className="history-message">
              The original response body was truncated during execution.
            </p>
          )}

          <p className="history-message">
            Historical response bodies and request details are not
            currently exposed by the backend.
          </p>

          <div className="history-item-actions">
            <label className="history-compare-select">
              <input
                type="checkbox"
                checked={selectedForComparison}
                onChange={onCompareSelect}
              />
              Select for comparison
            </label>

            <button
              type="button"
              className="history-delete-button"
              onClick={onDeleteRequest}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete execution"}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
