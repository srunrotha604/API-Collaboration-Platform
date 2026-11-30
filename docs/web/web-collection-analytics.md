# Web Collection Analytics Dashboard

Covers the analytics dashboard available for each collection in the web app: endpoints used, dashboard metrics, visualizations, filtering, exports, and known limitations.

---

## Access

In the **Collections** sidebar, every collection row has a chart icon (bar chart). Clicking it opens the analytics dashboard in the right pane. Clicking the icon again, or selecting any request, closes the dashboard and returns to the request pane.

---

## Backend endpoints integrated

All eight analytics endpoints are called from `CollectionAnalyticsService` in `@apihub/api-client`:

| # | Endpoint (relative to `.../collections/{id}/analytics`) | Method | Description |
|---|---|---|---|
| 1 | `/execution-statistics` | GET | Totals, success/failure counts, rates, fastest/slowest, distributions |
| 2 | `/execution-time-series` | GET | Execution counts + avg duration by time interval |
| 3 | `/slow-requests` | GET | Executions above a configurable duration threshold |
| 4 | `/performance-regressions` | GET | Requests that slowed by ≥ N% vs the previous period |
| 5 | `/latency-percentiles` | GET | p50, p95, p99 across all executions |
| 6 | `/failures` | GET | Per-request failure rates, last error, status distribution |
| 7 | `/request-health` | GET | Per-request health score and status |
| 8 | `/health` | GET | Aggregate collection health score and status |

Endpoints 1–6 are required (dashboard shows an error if they fail). Endpoints 7–8 (time-series and performance-regressions) fail gracefully — their sections are hidden rather than blocking the whole dashboard.

---

## Dashboard metrics

### Key stats (top row)

| Metric | Source field | Notes |
|---|---|---|
| Total executions | `stats.totalExecutions` | All executions in the filtered period |
| Successful executions | `stats.successfulExecutions` | — |
| Failed executions | `stats.failedExecutions` | Shown in red when > 0 |
| Success rate | `stats.successRate` | Green ≥ 90%, red otherwise |
| Average response time | `stats.averageDurationMs` | Formatted by `formatDuration` |
| Slow requests | `slowRequests.slowExecutions` | Executions above the threshold |
| Collection health | `health.healthStatus` / `health.healthScore` | Badge: Excellent / Good / Warning / Critical / NoData |

### Latency percentiles

| Metric | Field |
|---|---|
| p50 (median) | `percentiles.p50Ms` |
| p95 | `percentiles.p95Ms` |
| p99 | `percentiles.p99Ms` |
| Total samples | `percentiles.sampleCount` |

Returns `N/A` when the value is `null` (insufficient data).

---

## Visualizations

### Execution volume over time

An inline SVG line chart showing `totalExecutions`, `successfulExecutions`, and `failedExecutions` per interval point. The interval is auto-selected:

- Range ≤ 2 days → `hour` intervals
- Range > 2 days → `day` intervals (default)

The chart also shows a summary: peak executions, average per interval, and total interval count.

### Status code distribution

Horizontal bar chart of HTTP status codes sorted by frequency.

### Method distribution

Horizontal bar chart of HTTP methods sorted by frequency.

### Performance regressions

Table of requests whose average duration increased by ≥ the backend's `regressionThresholdPercentage` vs the previous period. The comparison period is derived from the selected date range:

```
periodDays = min(max(floor(rangeDays / 2), 1), 30)
currentPeriodTo = end of selected range (or today)
```

The section is hidden when there are no regressions.

### Request health table

Per-request health score, health status, total executions, success rate, and average duration.

### Slow requests table

Executions that exceeded the backend's configured threshold. Shows request name, method, duration (highlighted in red), status code, and timestamp.

### Failure analysis table

Per-request failure counts, failure rate, and timestamp of last failure.

### Most executed requests

Horizontal bar chart showing the top N most-executed requests.

---

## Filtering

All eight endpoints accept optional `from` / `to` ISO 8601 datetime filters. The dashboard provides:

- **Preset buttons** — 7d, 30d, 90d (default on load: last 30 days)
- **Custom date pickers** — `from` date input + `to` date input
- **Refresh button** — re-fetches all endpoints with current filter values

Changing any filter or clicking a preset automatically re-fetches all data. The `from` value is sent as `{date}T00:00:00.000Z` and `to` as `{date}T23:59:59.999Z`.

---

## Export

Export buttons appear in the header when data is loaded. Both exports are **client-side** from the currently loaded data — they do not hit the backend again and do not apply pagination. There is no server-side analytics export endpoint.

### JSON export

Downloads `analytics-{collectionId}.json` containing:

```json
{
  "collectionId": "...",
  "collectionName": "...",
  "exportedAt": "...",
  "dateRange": { "from": "...", "to": "..." },
  "statistics": { ... },
  "health": { ... },
  "latencyPercentiles": { ... },
  "slowRequests": { ... },
  "failures": { ... },
  "requestHealth": [ ... ],
  "timeSeries": [ ... ] | null,
  "regressions": [ ... ] | null
}
```

### CSV export

Downloads `analytics-{collectionId}.csv` containing summary metrics only (not per-request tables):

- Total / Successful / Failed executions
- Success rate, average / fastest / slowest duration
- Health status and score
- p50 / p95 / p99 latencies
- Slow execution count and threshold

---

## Known limitations

- **No server-side analytics export.** Exports contain only the data already loaded in the browser. For large datasets, use the JSON export (most complete) with the narrowest date range that covers the period of interest.
- **Time-series and regression failures are silent.** If these endpoints return an error (e.g. insufficient data), their sections are hidden without an error message.
- **No drill-down to request history.** The dashboard displays request names but does not currently provide a click-through to the history panel for that request.
- **No real-time refresh.** Data reflects the state at load time. Use the Refresh button to update.
- **Performance regressions require sufficient data.** The backend needs executions in both the current and previous period to detect regressions. If either period has no data, the section will be empty.
