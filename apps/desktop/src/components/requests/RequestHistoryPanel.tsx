import "./RequestHistoryPanel.css";
import { useCallback, useEffect, useState } from "react";
import { requestHistoryService } from "../../lib/api";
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

  return (
    <section className="rhp">
      <div className="rhp__header">
        <div>
          <h3 className="rhp__title">Execution History</h3>
          <span className="rhp__count">{history?.totalCount ?? 0} executions</span>
        </div>
        <button
          type="button"
          className="rhp__refresh-btn"
          onClick={() => void loadHistory()}
          disabled={loading}
        >
          Refresh
        </button>
      </div>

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
        />
      ))}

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
}

function HistoryItem({ item, expanded, onToggle }: HistoryItemProps) {
  return (
    <article className="rhp__item">
      <button type="button" className="rhp__item-summary" onClick={onToggle}>
        <div className="rhp__item-main">
          <span className={`rhp__status ${item.isSuccessful ? "rhp__status--ok" : "rhp__status--err"}`}>
            {item.statusCode ?? "Error"}
          </span>
          <span className="rhp__method">{item.method}</span>
          <span className="rhp__url">{item.url}</span>
        </div>
        <div className="rhp__item-meta">
          <span>{item.durationMs} ms</span>
          <span>{new Date(item.startedAt).toLocaleString()}</span>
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
              <strong>{item.durationMs} ms</strong>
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
        </div>
      )}
    </article>
  );
}
