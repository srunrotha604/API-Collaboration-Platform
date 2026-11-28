import "./CollectionAnalyticsDashboard.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { collectionAnalyticsService } from "../../lib/api";
import { formatDuration } from "@apihub/utils";
import { PerformanceRegressionSection } from "./PerformanceRegressionSection";
import { ExecutionTimeSeriesChart } from "./ExecutionTimeSeriesChart";
import type {
  CollectionExecutionStatisticsResponse,
  CollectionHealthResponse,
  ExecutionLatencyPercentilesResponse,
  ExecutionTimeSeriesResponse,
  PerformanceRegressionResponse,
  RequestFailureAnalyticsResponse,
  RequestHealthResponse,
  SlowRequestStatisticsResponse,
} from "@apihub/api-client";

interface Props {
  workspaceId: string;
  collectionId: string;
  collectionName?: string;
}

interface DateRange {
  from: string;
  to: string;
}

interface DashboardData {
  stats: CollectionExecutionStatisticsResponse;
  health: CollectionHealthResponse;
  percentiles: ExecutionLatencyPercentilesResponse;
  requestHealth: RequestHealthResponse;
  failures: RequestFailureAnalyticsResponse;
  slowRequests: SlowRequestStatisticsResponse;
  regressions: PerformanceRegressionResponse;
  timeSeries: ExecutionTimeSeriesResponse | null;
}

export function CollectionAnalyticsDashboard({ workspaceId, collectionId, collectionName }: Props) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRange>({ from: "", to: "" });
  const [slowThresholdMs, setSlowThresholdMs] = useState(1000);
  const [slowLimit, setSlowLimit] = useState(20);
  const [periodDays, setPeriodDays] = useState(7);
  const [regressionThreshold, setRegressionThreshold] = useState(50);
  const [timeSeriesInterval, setTimeSeriesInterval] = useState<"hour" | "day">("day");
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestSequence.current;

    setLoading(true);
    setError(null);
    setData(null);

    if (
      dateRange.from &&
      dateRange.to &&
      dateRange.from > dateRange.to
    ) {
      setError("Start date cannot be later than end date.");
      setLoading(false);
      return;
    }

    const query = {
      from: dateRange.from
        ? `${dateRange.from}T00:00:00.000Z`
        : undefined,
      to: dateRange.to
        ? `${dateRange.to}T23:59:59.999Z`
        : undefined,
    };

    try {
      const [
        stats,
        health,
        percentiles,
        requestHealth,
        failures,
        slowRequests,
        regressions,
        timeSeries,
      ] = await Promise.all([
        collectionAnalyticsService.getExecutionStatistics(
          workspaceId, collectionId, query
        ),
        collectionAnalyticsService.getCollectionHealth(
          workspaceId, collectionId, query
        ),
        collectionAnalyticsService.getLatencyPercentiles(
          workspaceId, collectionId, query
        ),
        collectionAnalyticsService.getRequestHealth(
          workspaceId, collectionId, query
        ),
        collectionAnalyticsService.getFailureAnalytics(
          workspaceId, collectionId, query
        ),
        collectionAnalyticsService.getSlowRequests(
          workspaceId, collectionId, { ...query, thresholdMs: slowThresholdMs, limit: slowLimit }
        ),
        collectionAnalyticsService.getPerformanceRegressions(
          workspaceId, collectionId, {
            currentPeriodTo: new Date().toISOString(),
            periodDays,
            regressionThresholdPercentage: regressionThreshold,
          }
        ),
        query.from && query.to
          ? collectionAnalyticsService.getTimeSeries(workspaceId, collectionId, {
              from: query.from,
              to: query.to,
              interval: timeSeriesInterval,
            })
          : Promise.resolve(null),
      ]);

      if (requestId !== requestSequence.current) return;

      setData({
        stats,
        health,
        percentiles,
        requestHealth,
        failures,
        slowRequests,
        regressions,
        timeSeries,
      });
    } catch (err) {
      if (requestId !== requestSequence.current) return;

      setError(
        err instanceof Error
          ? err.message
          : "Failed to load collection analytics."
      );
    } finally {
      if (requestId === requestSequence.current) {
        setLoading(false);
      }
    }
  }, [workspaceId, collectionId, dateRange, slowThresholdMs, slowLimit, periodDays, regressionThreshold, timeSeriesInterval]);

  useEffect(() => {
    void load();

    return () => {
      requestSequence.current += 1;
    };
  }, [load]);

  return (
    <div className="cad">
      <div className="cad__header">
        <div>
          <h2 className="cad__title">
            {collectionName ? `${collectionName} — Analytics` : "Collection Analytics"}
          </h2>
          <span className="cad__subtitle">Execution history across all requests</span>
        </div>

        <div className="cad__controls">
          <input
            type="date"
            className="cad__date-input"
            value={dateRange.from}
            onChange={(e) => setDateRange((d) => ({ ...d, from: e.target.value }))}
          />
          <span style={{ fontSize: "12px", color: "#9ca3af" }}>to</span>
          <input
            type="date"
            className="cad__date-input"
            value={dateRange.to}
            onChange={(e) => setDateRange((d) => ({ ...d, to: e.target.value }))}
          />
          <label className="cad__filter-label">
            Interval
            <select
              className="cad__select"
              value={timeSeriesInterval}
              onChange={(e) => setTimeSeriesInterval(e.target.value as "hour" | "day")}
            >
              <option value="hour">Hourly</option>
              <option value="day">Daily</option>
            </select>
          </label>
          <label className="cad__filter-label">
            Slow threshold (ms)
            <input
              type="number"
              className="cad__number-input"
              min={1}
              max={300000}
              value={slowThresholdMs}
              onChange={(e) =>
                setSlowThresholdMs(
                  Math.min(300000, Math.max(1, Number(e.target.value) || 1))
                )
              }
            />
          </label>
          <label className="cad__filter-label">
            Result limit
            <input
              type="number"
              className="cad__number-input"
              min={1}
              max={100}
              value={slowLimit}
              onChange={(e) =>
                setSlowLimit(
                  Math.min(100, Math.max(1, Number(e.target.value) || 1))
                )
              }
            />
          </label>
          <label className="cad__filter-label">
            Comparison period (days)
            <input
              type="number"
              className="cad__number-input"
              min={1}
              max={90}
              value={periodDays}
              onChange={(e) =>
                setPeriodDays(
                  Math.min(90, Math.max(1, Number(e.target.value) || 1))
                )
              }
            />
          </label>
          <label className="cad__filter-label">
            Regression threshold (%)
            <input
              type="number"
              className="cad__number-input"
              min={0}
              max={1000}
              value={regressionThreshold}
              onChange={(e) =>
                setRegressionThreshold(
                  Math.min(1000, Math.max(0, Number(e.target.value) || 0))
                )
              }
            />
          </label>
          <button
            type="button"
            className="cad__btn"
            onClick={() => setDateRange({ from: "", to: "" })}
            disabled={!dateRange.from && !dateRange.to}
          >
            Clear
          </button>
          <button
            type="button"
            className="cad__btn"
            onClick={() => void load()}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="cad__error">{error}</div>}

      {loading && <p className="cad__loading">Loading analytics…</p>}

      {!loading && data && (
        <>
          <StatCards stats={data.stats} health={data.health} />
          <ExecutionTimeSeriesChart timeSeries={data.timeSeries} />
          <LatencySection percentiles={data.percentiles} />
          <DistributionSection stats={data.stats} />
          <RequestHealthSection requestHealth={data.requestHealth} />
          <PerformanceRegressionSection regressions={data.regressions} threshold={regressionThreshold} />
          <SlowRequestsSection slowRequests={data.slowRequests} />
          <FailureSection failures={data.failures} />
          <MostExecutedSection stats={data.stats} />
        </>
      )}
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────

function StatCards({ stats, health }: {
  stats: CollectionExecutionStatisticsResponse;
  health: CollectionHealthResponse;
}) {
  return (
    <div className="cad__stat-grid">
      <div className="cad__stat-card">
        <span className="cad__stat-label">Total executions</span>
        <span className="cad__stat-value">{stats.totalExecutions.toLocaleString()}</span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Success rate</span>
        <span className={`cad__stat-value ${stats.successRate >= 90 ? "cad__stat-value--green" : "cad__stat-value--red"}`}>
          {stats.successRate.toFixed(1)}%
        </span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Average response</span>
        <span className="cad__stat-value">{formatDuration(stats.averageDurationMs)}</span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Failed executions</span>
        <span className={`cad__stat-value ${stats.failedExecutions > 0 ? "cad__stat-value--red" : ""}`}>
          {stats.failedExecutions.toLocaleString()}
        </span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Collection health</span>
        <div
          className={`cad__health-badge cad__health-badge--${health.healthStatus}`}
          style={{ marginTop: "4px" }}
        >
          {health.healthStatus} ({health.healthScore.toFixed(0)})
        </div>
      </div>
    </div>
  );
}

function LatencySection({ percentiles }: { percentiles: ExecutionLatencyPercentilesResponse }) {
  return (
    <div className="cad__section">
      <h3 className="cad__section-title">Latency Percentiles</h3>
      <div className="cad__percentile-grid">
        <div className="cad__percentile-card">
          <span className="cad__percentile-label">p50 (median)</span>
          <span className="cad__percentile-value">
            {percentiles.p50Ms === null ? "N/A" : formatDuration(percentiles.p50Ms)}
          </span>
        </div>
        <div className="cad__percentile-card">
          <span className="cad__percentile-label">p95</span>
          <span className="cad__percentile-value">
            {percentiles.p95Ms === null ? "N/A" : formatDuration(percentiles.p95Ms)}
          </span>
        </div>
        <div className="cad__percentile-card">
          <span className="cad__percentile-label">p99</span>
          <span className="cad__percentile-value">
            {percentiles.p99Ms === null ? "N/A" : formatDuration(percentiles.p99Ms)}
          </span>
        </div>
        <div className="cad__percentile-card">
          <span className="cad__percentile-label">Total samples</span>
          <span className="cad__percentile-value">{percentiles.sampleCount.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}

function DistributionSection({ stats }: { stats: CollectionExecutionStatisticsResponse }) {
  const statusEntries = Object.entries(stats.statusCodeDistribution)
    .sort((a, b) => Number(b[1]) - Number(a[1]));
  const methodEntries = Object.entries(stats.methodDistribution)
    .sort((a, b) => Number(b[1]) - Number(a[1]));

  const statusMax = Math.max(1, ...statusEntries.map(([, v]) => Number(v)));
  const methodMax = Math.max(1, ...methodEntries.map(([, v]) => Number(v)));

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
      <div className="cad__section">
        <h3 className="cad__section-title">Status Code Distribution</h3>
        {statusEntries.length === 0
          ? <p className="cad__empty">No data</p>
          : statusEntries.map(([code, count]) => (
            <div className="cad__dist-row" key={code}>
              <span className="cad__dist-label">{code}</span>
              <div className="cad__dist-bar-track">
                <div
                  className="cad__dist-bar-fill"
                  style={{ width: `${(Number(count) / statusMax) * 100}%` }}
                />
              </div>
              <span className="cad__dist-count">{Number(count).toLocaleString()}</span>
            </div>
          ))
        }
      </div>

      <div className="cad__section">
        <h3 className="cad__section-title">Method Distribution</h3>
        {methodEntries.length === 0
          ? <p className="cad__empty">No data</p>
          : methodEntries.map(([method, count]) => (
            <div className="cad__dist-row" key={method}>
              <span className="cad__dist-label">{method}</span>
              <div className="cad__dist-bar-track">
                <div
                  className="cad__dist-bar-fill"
                  style={{ width: `${(Number(count) / methodMax) * 100}%`, background: "#8b5cf6" }}
                />
              </div>
              <span className="cad__dist-count">{Number(count).toLocaleString()}</span>
            </div>
          ))
        }
      </div>
    </div>
  );
}

function RequestHealthSection({ requestHealth }: { requestHealth: RequestHealthResponse }) {
  if (requestHealth.requests.length === 0) return null;

  return (
    <div className="cad__section">
      <h3 className="cad__section-title">Request Health ({requestHealth.totalRequests} requests)</h3>
      <div className="cad__table-wrapper">
        <table className="cad__table">
          <thead>
            <tr>
              <th>Request</th>
              <th>Method</th>
              <th>Health</th>
              <th>Executions</th>
              <th>Success</th>
              <th>Avg duration</th>
            </tr>
          </thead>
          <tbody>
            {requestHealth.requests.map((r) => (
              <tr key={r.requestId}>
                <td>{r.requestName}</td>
                <td><span className="cad__method">{r.method}</span></td>
                <td>
                  <span className={`cad__health-score cad__health-score--${r.healthStatus}`}>
                    {r.healthStatus} {r.healthScore.toFixed(0)}
                  </span>
                </td>
                <td>{r.totalExecutions.toLocaleString()}</td>
                <td>{r.successRate.toFixed(1)}%</td>
                <td>{formatDuration(r.averageDurationMs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SlowRequestsSection({ slowRequests }: { slowRequests: SlowRequestStatisticsResponse }) {
  return (
    <div className="cad__section">
      <h3 className="cad__section-title">
        Slow Requests — threshold {formatDuration(slowRequests.thresholdMs)}
        {" "}({slowRequests.slowExecutions.toLocaleString()} of{" "}
        {slowRequests.totalExecutions.toLocaleString()} executions,{" "}
        {slowRequests.slowExecutionPercentage.toFixed(1)}%)
      </h3>

      {slowRequests.slowestRequests.length === 0 ? (
        <p className="cad__empty">No slow executions above threshold.</p>
      ) : (
        <div className="cad__table-wrapper">
          <table className="cad__table">
            <thead>
              <tr>
                <th>Request</th>
                <th>Method</th>
                <th>Duration</th>
                <th>Status</th>
                <th>Started</th>
              </tr>
            </thead>
            <tbody>
              {slowRequests.slowestRequests.map((item, i) => (
                <tr key={`${item.requestId}-${i}`}>
                  <td>{item.requestName}</td>
                  <td><span className="cad__method">{item.method}</span></td>
                  <td style={{ fontWeight: 600, color: "#b91c1c" }}>{formatDuration(item.durationMs)}</td>
                  <td>{item.statusCode ?? "ERR"}</td>
                  <td>{new Date(item.startedAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function FailureSection({ failures }: { failures: RequestFailureAnalyticsResponse }) {
  if (failures.requests.length === 0) return null;

  return (
    <div className="cad__section">
      <h3 className="cad__section-title">
        Failure Analysis — {failures.failedExecutions.toLocaleString()} failed (
        {failures.failureRate.toFixed(1)}% failure rate)
      </h3>
      <div className="cad__table-wrapper">
        <table className="cad__table">
          <thead>
            <tr>
              <th>Request</th>
              <th>Method</th>
              <th>Failures</th>
              <th>Failure rate</th>
              <th>Last failed</th>
            </tr>
          </thead>
          <tbody>
            {failures.requests.map((r) => (
              <tr key={r.requestId}>
                <td>{r.requestName}</td>
                <td><span className="cad__method">{r.method}</span></td>
                <td style={{ color: "#b91c1c", fontWeight: 600 }}>
                  {r.failedExecutions.toLocaleString()}
                </td>
                <td>{r.failureRate.toFixed(1)}%</td>
                <td>
                  {r.lastFailedAt
                    ? new Date(r.lastFailedAt).toLocaleString()
                    : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MostExecutedSection({ stats }: { stats: CollectionExecutionStatisticsResponse }) {
  if (stats.mostExecutedRequests.length === 0) return null;

  const max = stats.mostExecutedRequests[0].executionCount;

  return (
    <div className="cad__section">
      <h3 className="cad__section-title">Most Executed Requests</h3>
      {stats.mostExecutedRequests.map((r) => (
        <div className="cad__dist-row" key={r.requestId}>
          <span className="cad__dist-label" style={{ minWidth: "180px", maxWidth: "280px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {r.requestName}
          </span>
          <div className="cad__dist-bar-track">
            <div
              className="cad__dist-bar-fill"
              style={{ width: `${(r.executionCount / max) * 100}%`, background: "#10b981" }}
            />
          </div>
          <span className="cad__dist-count">{r.executionCount.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}
