# Web Request Editor (Step 328)

## Overview

When a user selects a request in the CollectionExplorer tree, the right pane renders the **RequestExecutionPane** — a combined request viewer and executor. The web request editor is intentionally scoped to read-and-execute; request metadata (name, method, URL, headers, body) is authored in the desktop app or via the API and stored server-side.

---

## Files

| File | Purpose |
|------|---------|
| `apps/web/src/features/requests/RequestExecutionPane.tsx` | Request viewer + Send button + response viewer |
| `apps/web/src/features/requests/RequestExecutionPane.css` | Pane styles (light + dark) |
| `apps/web/src/features/collections/CollectionExplorer.tsx` | Renders `RequestExecutionPane` in its right pane when a request is selected |

---

## Component API

```ts
interface Props {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  requestName: string;
  method: string;       // e.g. "GET", "POST"
  url: string;
  collectionName: string;
}
```

The `CollectionExplorer` passes a `key={selected.request.id}` on the pane so React re-mounts it (resetting execution state) when the user switches requests.

---

## Request Header

Displays three elements horizontally:

| Element | Detail |
|---------|--------|
| Method badge | Color-coded: GET #10b981, POST #f59e0b, PUT #6366f1, PATCH #8b5cf6, DELETE #ef4444, HEAD/OPTIONS #64748b |
| Request name | Plain text, truncates with ellipsis |
| **Send** button | Calls `requestExecutionService.execute(workspaceId, collectionId, requestId)` |

---

## URL Bar

Renders the saved URL as a read-only display below the header. Shows `No URL set` in italic when the URL field is empty.

---

## Execution

```
POST /api/v1/workspaces/{workspaceId}/collections/{collectionId}/requests/{requestId}/execute
```

The backend resolves environment variable substitutions (e.g. `{{base_url}}`) before forwarding the request. The frontend passes no raw headers or body — it delegates entirely to the server-side execution engine.

**States during execution:**

| State | UI |
|-------|----|
| Initial | Empty state: "Click Send to execute this request" |
| In-flight (no prior response) | Spinner + "Executing…" |
| In-flight (prior response exists) | Response remains visible + small inline spinner in the status bar |
| Network / connection error | Red error banner; previous response preserved |
| HTTP response received | Response viewer |

---

## Response Viewer

### Status bar

Displays: HTTP status code + reason phrase (color-coded), duration in ms, response body size.

| Status range | Color class |
|---|---|
| < 300 | `rp-status--success` (green) |
| 300–399 | `rp-status--redirect` (blue) |
| 400–499 | `rp-status--warning` (amber) |
| ≥ 500 | `rp-status--error` (red) |

### Tabs

| Tab | Contents |
|-----|----------|
| **Body** | Response body, auto-formatted as JSON when parseable; 1 MiB display limit with truncation notice |
| **Headers** | Response header name/value table |
| **Details** | Full timing breakdown and execution metadata |

### Body toolbar

- **Format** badge (JSON / Text) indicating whether auto-format was applied
- **Copy** button — copies raw body to clipboard; shows "Copied!" confirmation for 2 s
- Truncation notice when body exceeds the 1 MiB preview limit

---

## Limitations

| Limitation | Detail |
|------------|--------|
| Read-only fields | Method, URL, headers, and request body cannot be edited in the web UI; modifications require the desktop app or API |
| No environment picker | The active environment is managed per-workspace in the Environments section; the execution pane cannot override it |
| No pre/post-request scripts | Scripting is not implemented in either the web or desktop UI |
| No request history link | The pane has no shortcut to open the request's execution history; users navigate separately to the History section |
