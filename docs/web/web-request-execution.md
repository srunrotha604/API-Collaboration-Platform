# Web — Request Execution and Response Viewer

**Step 327 — implemented 2026-11-29**

---

## 1. Existing functionality (pre-step)

- `requestExecutionService.execute(workspaceId, collectionId, requestId)` existed in `@apihub/api-client`.
- `RequestExecutionResponse` type was fully defined with all backend fields.
- The collection pane showed only a placeholder ("Full editing experience available in the next step").
- No Send button, no response display.

---

## 2. Implemented changes

| File | Change |
|---|---|
| `features/requests/RequestExecutionPane.tsx` | New component — Send button, loading state, response viewer with Body/Headers/Details tabs |
| `features/requests/RequestExecutionPane.css` | Styles for the execution pane (`rp-` prefix, CSS token system, dark mode) |
| `features/collections/CollectionExplorer.tsx` | Pane now renders `<RequestExecutionPane key={requestId} …>` instead of placeholder |

---

## 3. Execution workflow

1. User selects a saved request from the collection tree.
2. The right pane shows the request name, method, saved URL, and collection breadcrumb.
3. User clicks **Send**.
4. The UI shows a loading spinner on the Send button.
5. `POST /api/v1/workspaces/{id}/collections/{id}/requests/{id}/execute` is called.
6. The backend loads the saved request, resolves environment variables server-side, and executes the HTTP call.
7. On success: response viewer appears with status bar, Body/Headers/Details tabs.
8. On network or HTTP error: an error banner appears. The previous response (if any) is preserved below.

**Save-before-execute:** Only the saved request is executed. There is no local editor yet — this is established by design for Step 326/327. The backend always reads from the database, never from client state.

---

## 4. Response viewer

### Status bar

| Field | Source |
|---|---|
| HTTP status code + reason phrase | `statusCode`, `reasonPhrase` |
| Duration | `durationMs` |
| Response size | `responseSizeBytes` |

Status badge is color-coded:
- 2xx → green
- 3xx → indigo
- 4xx → amber
- 5xx → red
- Error (no status) → red

### Body tab

- JSON responses are pretty-printed (`JSON.parse` + `JSON.stringify(_, null, 2)`).
- Non-JSON responses are displayed as raw text.
- **Copy** button copies the full raw body to the clipboard.
- Empty body shows "No response body."
- Display is limited to 1 MiB (client-side). A warning banner appears if the body exceeds this.
- Backend truncation (`ResponseBodyTruncated = true`) shows a separate warning banner.

### Headers tab

- Shows all response headers in a table (name in accent color, value in monospace).
- Tab label shows the count: `Headers (N)`.
- Empty state shown if no headers returned.

### Details tab

| Field | Source |
|---|---|
| Method | `method` |
| URL (resolved) | `url` |
| Status | `statusCode + reasonPhrase` |
| Content Type | `contentType` |
| Response Size | `responseSizeBytes` |
| Duration | `durationMs` |
| Started At | `startedAt` |
| Completed At | `completedAt` |
| Env Variables Resolved | `environmentAudit.resolvedVariableCount` (shown only when present) |
| Execution ID | `executionId` |

---

## 5. Error and loading behavior

| Scenario | Behavior |
|---|---|
| No execution yet | Empty state: "Click Send to execute this request." |
| First execution in progress | Loading spinner replaces empty state; Send button shows spinner + "Sending…" |
| Re-execution in progress | Spinner on Send button; previous response remains visible |
| Network error / timeout | Error banner below URL bar; previous response preserved |
| HTTP error response (4xx/5xx) | Displayed normally as a response — it is a valid result, not an error |
| Backend error message in response | `errorMessage` shown in a red banner above tabs |
| Backend truncated body | Yellow warning above tabs |
| Client display limit exceeded | Yellow warning above tabs |

**No duplicate submissions**: Send button is disabled (`disabled={executing}`) during an in-flight request.

---

## 6. State reset on request switch

`<RequestExecutionPane key={requestId} …>` is used in `CollectionExplorer.tsx`. When the user selects a different request, React unmounts and remounts the component, clearing execution state (previous response, error, active tab). This prevents stale responses from one request appearing against another.

---

## 7. Backend integration

| Step | Method | Path |
|---|---|---|
| Execute request | `POST` | `/api/v1/workspaces/{workspaceId}/collections/{collectionId}/requests/{requestId}/execute` |

The backend (`HttpRequestExecutionService`) loads the saved request, runs it through `VariableResolutionService` with the workspace's active environment, then executes the HTTP call. The result is persisted to execution history automatically.

**Environment variables:** Resolved server-side. The client does not need to send variable values. The `environmentAudit` field in the response reports how many variables were resolved.

---

## 8. Security

- Authentication tokens are never included in the response viewer. The backend strips authorization headers from the outbound request's response — only the target server's response headers are returned.
- Execution response data lives in component state only (not persisted in localStorage or cookies).
- Error messages from network failures are taken from the JavaScript `Error.message` — they do not expose server internals.
- Backend execution limits (URL allowlist, body size limits) remain authoritative on the server.

---

## 9. Remaining limitations

1. **No request editor** — URL, method, headers, params, body, auth are not editable in the UI yet (Step 328/329).
2. **Environment selection** — the active environment is used automatically but cannot be switched from this pane (Step 328).
3. **Syntax highlighting** — JSON is formatted but not color-highlighted. No third-party syntax highlighter is included.
4. **No abort/cancel** — a running request cannot be cancelled from the UI.
5. **No history shortcut** — the response is shown inline; navigating to the full execution history requires switching to the History section.
6. **Large binary responses** — binary/non-text content types are displayed as raw text. No image or binary preview.

---

## 10. Build result

`npm run build --workspace=@apihub/web` — passed, 0 errors.
