"use client";

import "./CollectionAnalyticsDashboard.css";
import { useCallback, useEffect, useState } from "react";
import { collectionAnalyticsService } from "@/lib/api";
import { formatDuration } from "@apihub/utils";
import type {
  CollectionExecutionStatisticsResponse,
  CollectionHealthResponse,
  ExecutionLatencyPercentilesResponse,
  ExecutionTimeSeriesPoint,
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
  timeSeries: ExecutionTimeSeriesResponse | null;
  regressions: PerformanceRegressionResponse | null;
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function presetRange(days: number): DateRange {
  const to = new Date();
  const from = new Date(Date.now() - days * 86_400_000);
  return { from: isoDate(from), to: isoDate(to) };
}

export function CollectionAnalyticsDashboard({
  workspaceId,
  collectionId,
  collectionName,
}: Props) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRange>(presetRange(30));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const from = dateRange.from ? `${dateRange.from}T00:00:00.000Z` : undefined;
    const to = dateRange.to ? `${dateRange.to}T23:59:59.999Z` : undefined;
    const query = { from, to };

    const tsFrom = from ?? `${isoDate(new Date(Date.now() - 30 * 86_400_000))}T00:00:00.000Z`;
    const tsTo = to ?? `${isoDate(new Date())}T23:59:59.999Z`;
    const daysDiff = Math.ceil(
      (new Date(tsTo).getTime() - new Date(tsFrom).getTime()) / 86_400_000
    );
    const interval: "hour" | "day" = daysDiff <= 2 ? "hour" : "day";
    const regressionPeriodDays = Math.min(Math.max(Math.floor(daysDiff / 2), 1), 30);

    try {
      const [stats, health, percentiles, requestHealth, failures, slowRequests, timeSeries, regressions] =
        await Promise.allSettled([
          collectionAnalyticsService.getExecutionStatistics(workspaceId, collectionId, query),
          collectionAnalyticsService.getCollectionHealth(workspaceId, collectionId, query),
          collectionAnalyticsService.getLatencyPercentiles(workspaceId, collectionId, query),
          collectionAnalyticsService.getRequestHealth(workspaceId, collectionId, query),
          collectionAnalyticsService.getFailureAnalytics(workspaceId, collectionId, query),
          collectionAnalyticsService.getSlowRequests(workspaceId, collectionId, query),
          collectionAnalyticsService.getTimeSeries(workspaceId, collectionId, {
            from: tsFrom,
            to: tsTo,
            interval,
          }),
          collectionAnalyticsService.getPerformanceRegressions(workspaceId, collectionId, {
            currentPeriodTo: tsTo,
            periodDays: regressionPeriodDays,
          }),
        ]);

      if (stats.status === "rejected") throw stats.reason as Error;
      if (health.status === "rejected") throw health.reason as Error;
      if (percentiles.status === "rejected") throw percentiles.reason as Error;
      if (requestHealth.status === "rejected") throw requestHealth.reason as Error;
      if (failures.status === "rejected") throw failures.reason as Error;
      if (slowRequests.status === "rejected") throw slowRequests.reason as Error;

      setData({
        stats: stats.value,
        health: health.value,
        percentiles: percentiles.value,
        requestHealth: requestHealth.value,
        failures: failures.value,
        slowRequests: slowRequests.value,
        timeSeries: timeSeries.status === "fulfilled" ? timeSeries.value : null,
        regressions: regressions.status === "fulfilled" ? regressions.value : null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  }, [workspaceId, collectionId, dateRange]);

  useEffect(() => {
    void load();
  }, [load]);

  function handlePreset(days: number) {
    setDateRange(presetRange(days));
  }

  function handleExportJson() {
    if (!data) return;
    const payload = {
      collectionId,
      collectionName,
      exportedAt: new Date().toISOString(),
      dateRange,
      statistics: data.stats,
      health: data.health,
      latencyPercentiles: data.percentiles,
      slowRequests: data.slowRequests,
      failures: data.failures,
      requestHealth: data.requestHealth.requests,
      timeSeries: data.timeSeries?.points ?? null,
      regressions: data.regressions?.regressions ?? null,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${collectionId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportCsv() {
    if (!data) return;
    const { stats, health, percentiles } = data;
    const rows: (string | number | null)[][] = [
      ["Metric", "Value"],
      ["Total Executions", stats.totalExecutions],
      ["Successful Executions", stats.successfulExecutions],
      ["Failed Executions", stats.failedExecutions],
      ["Success Rate (%)", stats.successRate.toFixed(2)],
      ["Average Duration (ms)", stats.averageDurationMs.toFixed(0)],
      ["Fastest Duration (ms)", stats.fastestDurationMs ?? "N/A"],
      ["Slowest Duration (ms)", stats.slowestDurationMs ?? "N/A"],
      ["Health Status", health.healthStatus],
      ["Health Score", health.healthScore.toFixed(0)],
      ["P50 (ms)", percentiles.p50Ms ?? "N/A"],
      ["P95 (ms)", percentiles.p95Ms ?? "N/A"],
      ["P99 (ms)", percentiles.p99Ms ?? "N/A"],
      ["Slow Executions", data.slowRequests.slowExecutions],
      ["Slow Threshold (ms)", data.slowRequests.thresholdMs],
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `analytics-${collectionId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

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
          <div className="cad__presets">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                className="cad__preset-btn"
                onClick={() => handlePreset(d)}
              >
                {d}d
              </button>
            ))}
          </div>
          <input
            type="date"
            className="cad__date-input"
            value={dateRange.from}
            onChange={(e) => setDateRange((dr) => ({ ...dr, from: e.target.value }))}
          />
          <span className="cad__date-sep">to</span>
          <input
            type="date"
            className="cad__date-input"
            value={dateRange.to}
            onChange={(e) => setDateRange((dr) => ({ ...dr, to: e.target.value }))}
          />
          <button
            type="button"
            className="cad__btn"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? "…" : "Refresh"}
          </button>
          {data && (
            <>
              <button
                type="button"
                className="cad__btn"
                title="Export full analytics as JSON (currently loaded data)"
                onClick={handleExportJson}
              >
                JSON ↓
              </button>
              <button
                type="button"
                className="cad__btn"
                title="Export summary metrics as CSV (currently loaded data)"
                onClick={handleExportCsv}
              >
                CSV ↓
              </button>
            </>
          )}
        </div>
      </div>

      {error && <div className="cad__error">{error}</div>}
      {loading && <p className="cad__loading">Loading analytics…</p>}

      {!loading && !data && !error && (
        <p className="cad__empty" style={{ padding: "48px 0" }}>No analytics data available.</p>
      )}

      {!loading && data && (
        <>
          <StatCards
            stats={data.stats}
            health={data.health}
            slowCount={data.slowRequests.slowExecutions}
          />
          <LatencySection percentiles={data.percentiles} />
          {data.timeSeries && (
            <TimeSeriesSection timeSeries={data.timeSeries} />
          )}
          <DistributionSection stats={data.stats} />
          {data.regressions && data.regressions.regressions.length > 0 && (
            <PerformanceRegressionSection regressions={data.regressions} />
          )}
          <RequestHealthSection requestHealth={data.requestHealth} />
          <SlowRequestsSection slowRequests={data.slowRequests} />
          <FailureSection failures={data.failures} />
          <MostExecutedSection stats={data.stats} />
        </>
      )}
    </div>
  );
}

// ── Stat cards ─────────────────────────────────────────────────────────────────

function StatCards({
  stats,
  health,
  slowCount,
}: {
  stats: CollectionExecutionStatisticsResponse;
  health: CollectionHealthResponse;
  slowCount: number;
}) {
  return (
    <div className="cad__stat-grid">
      <div className="cad__stat-card">
        <span className="cad__stat-label">Total executions</span>
        <span className="cad__stat-value">{stats.totalExecutions.toLocaleString()}</span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Successful</span>
        <span className="cad__stat-value cad__stat-value--green">
          {stats.successfulExecutions.toLocaleString()}
        </span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Failed</span>
        <span className={`cad__stat-value ${stats.failedExecutions > 0 ? "cad__stat-value--red" : ""}`}>
          {stats.failedExecutions.toLocaleString()}
        </span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Success rate</span>
        <span
          className={`cad__stat-value ${stats.successRate >= 90 ? "cad__stat-value--green" : "cad__stat-value--red"}`}
        >
          {stats.successRate.toFixed(1)}%
        </span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Avg response</span>
        <span className="cad__stat-value">{formatDuration(stats.averageDurationMs)}</span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Slow requests</span>
        <span className={`cad__stat-value ${slowCount > 0 ? "cad__stat-value--amber" : ""}`}>
          {slowCount.toLocaleString()}
        </span>
      </div>
      <div className="cad__stat-card">
        <span className="cad__stat-label">Collection health</span>
        <div className={`cad__health-badge cad__health-badge--${health.healthStatus}`} style={{ marginTop: "4px" }}>
          {health.healthStatus} ({health.healthScore.toFixed(0)})
        </div>
      </div>
    </div>
  );
}

// ── Latency percentiles ────────────────────────────────────────────────────────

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

// ── Time series chart ──────────────────────────────────────────────────────────

function TimeSeriesChart({ points }: { points: ExecutionTimeSeriesPoint[] }) {
  if (points.length < 2) {
    return <p className="cad__empty">Not enough data points to chart.</p>;
  }

  const W = 600, H = 140, PL = 4, PR = 4, PT = 8, PB = 24;
  const cW = W - PL - PR;
  const cH = H - PT - PB;
  const n = points.length;
  const maxVal = Math.max(...points.map((p) => p.totalExecutions), 1);

  const xOf = (i: number) => PL + (i / (n - 1)) * cW;
  const yOf = (v: number) => PT + cH - (v / maxVal) * cH;
  const baseY = PT + cH;

  const totalPts = points.map((p, i) => `${xOf(i)},${yOf(p.totalExecutions)}`).join(" ");
  const successPts = points.map((p, i) => `${xOf(i)},${yOf(p.successfulExecutions)}`).join(" ");
  const failPts = points.map((p, i) => `${xOf(i)},${yOf(p.failedExecutions)}`).join(" ");
  const areaD =
    `M${xOf(0)},${baseY} ` +
    points.map((p, i) => `L${xOf(i)},${yOf(p.totalExecutions)}`).join(" ") +
    ` L${xOf(n - 1)},${baseY} Z`;

  const labelCount = Math.min(5, n);
  const step = Math.floor((n - 1) / Math.max(labelCount - 1, 1));
  const labelIdxs = Array.from({ length: labelCount }, (_, k) => Math.min(k * step, n - 1));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="cad__timeseries-svg" aria-hidden="true">
      {[0.25, 0.5, 0.75, 1].map((t) => (
        <line
          key={t}
          x1={PL}
          y1={PT + cH * (1 - t)}
          x2={W - PR}
          y2={PT + cH * (1 - t)}
          stroke="currentColor"
          strokeOpacity="0.1"
          strokeWidth="1"
        />
      ))}
      <path d={areaD} fill="rgba(99,102,241,0.08)" />
      <polyline points={successPts} fill="none" stroke="#10b981" strokeWidth="1.5" />
      <polyline points={failPts} fill="none" stroke="#ef4444" strokeWidth="1.5" />
      <polyline points={totalPts} fill="none" stroke="#6366f1" strokeWidth="2" />
      {labelIdxs.map((i) => (
        <text key={i} x={xOf(i)} y={H - 4} textAnchor="middle" className="cad__chart-label">
          {new Date(points[i].timestamp).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
        </text>
      ))}
    </svg>
  );
}

function TimeSeriesSection({ timeSeries }: { timeSeries: ExecutionTimeSeriesResponse }) {
  const { points, interval } = timeSeries;
  return (
    <div className="cad__section">
      <div className="cad__section-header">
        <h3 className="cad__section-title" style={{ margin: 0 }}>
          Execution Volume — {interval === "hour" ? "hourly" : "daily"} intervals
        </h3>
        <div className="cad__legend">
          <span className="cad__legend-item cad__legend-item--total">Total</span>
          <span className="cad__legend-item cad__legend-item--success">Success</span>
          <span className="cad__legend-item cad__legend-item--fail">Failed</span>
        </div>
      </div>
      <div className="cad__chart-wrap">
        <TimeSeriesChart points={points} />
      </div>
      {points.length > 0 && (
        <div className="cad__timeseries-summary">
          <span>Peak: {Math.max(...points.map((p) => p.totalExecutions)).toLocaleString()}</span>
          <span>
            Avg/interval:{" "}
            {(
              points.reduce((s, p) => s + p.totalExecutions, 0) / points.length
            ).toFixed(1)}
          </span>
          <span>Intervals: {points.length}</span>
        </div>
      )}
    </div>
  );
}

// ── Status / method distribution ───────────────────────────────────────────────

function DistributionSection({ stats }: { stats: CollectionExecutionStatisticsResponse }) {
  const statusEntries = Object.entries(stats.statusCodeDistribution).sort(
    (a, b) => Number(b[1]) - Number(a[1])
  );
  const methodEntries = Object.entries(stats.methodDistribution).sort(
    (a, b) => Number(b[1]) - Number(a[1])
  );
  const statusMax = Math.max(1, ...statusEntries.map(([, v]) => Number(v)));
  const methodMax = Math.max(1, ...methodEntries.map(([, v]) => Number(v)));

  return (
    <div className="cad__dist-grid">
      <div className="cad__section">
        <h3 className="cad__section-title">Status Code Distribution</h3>
        {statusEntries.length === 0 ? (
          <p className="cad__empty">No data</p>
        ) : (
          statusEntries.map(([code, count]) => (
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
        )}
      </div>

      <div className="cad__section">
        <h3 className="cad__section-title">Method Distribution</h3>
        {methodEntries.length === 0 ? (
          <p className="cad__empty">No data</p>
        ) : (
          methodEntries.map(([method, count]) => (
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
        )}
      </div>
    </div>
  );
}

// ── Performance regressions ────────────────────────────────────────────────────

function PerformanceRegressionSection({
  regressions,
}: {
  regressions: PerformanceRegressionResponse;
}) {
  return (
    <div className="cad__section cad__section--warn">
      <h3 className="cad__section-title">
        Performance Regressions — {regressions.regressions.length} detected (≥
        {regressions.regressionThresholdPercentage}% slower than previous period)
      </h3>
      <div className="cad__table-wrapper">
        <table className="cad__table">
          <thead>
            <tr>
              <th>Request</th>
              <th>Method</th>
              <th>Previous avg</th>
              <th>Current avg</th>
              <th>Increase</th>
              <th>Sample count</th>
            </tr>
          </thead>
          <tbody>
            {regressions.regressions.map((r) => (
              <tr key={r.requestId}>
                <td>{r.requestName}</td>
                <td>
                  <span className="cad__method">{r.method}</span>
                </td>
                <td>{formatDuration(r.previousAverageDurationMs)}</td>
                <td style={{ fontWeight: 600 }}>{formatDuration(r.currentAverageDurationMs)}</td>
                <td>
                  <span className="cad__regression-badge">
                    +{r.increasePercentage.toFixed(1)}%
                  </span>
                </td>
                <td>
                  {r.currentExecutionCount} / {r.previousExecutionCount}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Request health ─────────────────────────────────────────────────────────────

function RequestHealthSection({ requestHealth }: { requestHealth: RequestHealthResponse }) {
  if (requestHealth.requests.length === 0) return null;

  return (
    <div className="cad__section">
      <h3 className="cad__section-title">
        Request Health ({requestHealth.totalRequests} requests)
      </h3>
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
                <td>
                  <span className="cad__method">{r.method}</span>
                </td>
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

// ── Slow requests ──────────────────────────────────────────────────────────────

function SlowRequestsSection({ slowRequests }: { slowRequests: SlowRequestStatisticsResponse }) {
  return (
    <div className="cad__section">
      <h3 className="cad__section-title">
        Slow Requests — threshold {formatDuration(slowRequests.thresholdMs)}{" "}
        ({slowRequests.slowExecutions.toLocaleString()} of{" "}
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
                  <td>
                    <span className="cad__method">{item.method}</span>
                  </td>
                  <td style={{ fontWeight: 600, color: "#b91c1c" }}>
                    {formatDuration(item.durationMs)}
                  </td>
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

// ── Failure analysis ───────────────────────────────────────────────────────────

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
                <td>
                  <span className="cad__method">{r.method}</span>
                </td>
                <td style={{ color: "#b91c1c", fontWeight: 600 }}>
                  {r.failedExecutions.toLocaleString()}
                </td>
                <td>{r.failureRate.toFixed(1)}%</td>
                <td>
                  {r.lastFailedAt ? new Date(r.lastFailedAt).toLocaleString() : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Most executed ──────────────────────────────────────────────────────────────

function MostExecutedSection({ stats }: { stats: CollectionExecutionStatisticsResponse }) {
  if (stats.mostExecutedRequests.length === 0) return null;

  const max = stats.mostExecutedRequests[0].executionCount;

  return (
    <div className="cad__section">
      <h3 className="cad__section-title">Most Executed Requests</h3>
      {stats.mostExecutedRequests.map((r) => (
        <div className="cad__dist-row" key={r.requestId}>
          <span
            className="cad__dist-label"
            style={{
              minWidth: "180px",
              maxWidth: "280px",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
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
