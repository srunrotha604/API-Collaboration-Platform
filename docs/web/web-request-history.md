# Web Request History

Covers the full request history experience in the web app: browsing, filtering, details, comparison, export, and deletion.

---

## History panel

The `RequestHistoryPanel` component (`apps/web/src/features/requests/RequestExecutionPane.tsx` hosts it) renders below the response pane when a request is selected. It is split into three tabs: **History**, **Detail**, and **Compare**.

History is scoped per request — each `GET /workspaces/{wid}/collections/{cid}/requests/{rid}/history` call returns only executions for that specific request.

---

## Endpoints used

| Action | Endpoint |
|---|---|
| List (paginated) | `GET .../history?page=&pageSize=&method=&statusCode=&isSuccessful=&from=&to=` |
| Single entry | `GET .../history/{historyId}` |
| Statistics | `GET .../history/statistics` |
| Export CSV | `GET .../history/export/csv?...` (up to 5 000 records) |
| Export JSON | `GET .../history/export/json?...` (up to 5 000 records) |
| Delete one | `DELETE .../history/{historyId}` |
| Delete all | `DELETE .../history/` |

---

## Filtering and sorting

All filtering is **server-side**. The UI sends query parameters; no client-side re-filtering occurs.

| Filter | Type | Notes |
|---|---|---|
| Method | `string` | GET, POST, PUT, PATCH, DELETE, … |
| Status code | `number` | Exact match |
| Success / Failure | `boolean` | Maps to `isSuccessful` |
| Date range | ISO strings | `from` and `to` |

Sorting is not currently exposed (the backend returns newest-first by default).

---

## Pagination

Page size defaults to **20**. The panel shows a simple Previous / Next control. Total count is displayed so users can see how many records match the active filters.

---

## History detail view

Expanding a history row shows the full entry. The list DTO and the detail DTO are identical (`RequestHistoryResponse`), so no extra network call is made — the already-loaded row data is used.

Fields displayed:

- Method, URL
- Status code + reason phrase
- Duration (ms)
- Response size (bytes)
- Content type
- Started / completed timestamps
- Error message (if any)
- Response headers (formatted)

> **Note:** Response body is **not** stored by the backend and is not available in history.

---

## Comparison

The Compare tab lets you pick two history entries and compare them side-by-side.

Comparable fields:

- Status code
- Duration (ms)
- Response size (bytes)
- Response headers

**Not comparable:** Response body — it is not stored.

---

## Export

Export buttons appear in the panel toolbar. They are disabled until at least one record exists (`totalCount > 0`).

### Server-side export (primary)

The backend streams up to **5 000 records** matching the active filters as a file download. The web client uses `ApiClient.getBlob()` (which handles the `Authorization` header) to fetch the binary response, then triggers a browser download via `URL.createObjectURL`.

```
GET .../history/export/csv?method=GET&from=2024-01-01T00:00:00Z
GET .../history/export/json?...
```

Filenames: `apihub-history-{requestId}.csv` / `apihub-history-{requestId}.json`

### Client-side fallback

If the server export fails, the panel falls back to exporting only the **current page** of results using the local `exportHistoryCsv` / `exportHistoryJson` helpers in `apps/web/src/lib/history-export.ts`.

---

## Deletion

### Single entry

Clicking the delete icon on a row opens a `ConfirmDialog` from `@apihub/ui`. Confirming sends `DELETE .../history/{historyId}` and refreshes the list.

### Delete all

A "Clear all" button in the toolbar opens a confirmation dialog. Confirming sends `DELETE .../history/` for the current request and reloads the list.

---

## Analytics

The panel also fetches `GET .../history/statistics` to display aggregate metrics (total executions, success rate, average duration, etc.) at the top of the History tab.

---

## Known limitations

- **Root requests only:** The history panel is accessible from the `RequestExecutionPane`, which is reachable only for requests loaded in the execution context. Requests inside collection folders are reachable via the folder tree; root requests via the collection root. There is no flat list of all requests across a collection.
- **No response body:** The backend does not persist response bodies, so they are unavailable in history entries.
- **Sort order fixed:** The backend always returns newest-first. Custom sort is not supported.
- **5 000-record export cap:** Server-side export is capped at 5 000 entries per request. For larger datasets, apply date-range filters and export in batches.
