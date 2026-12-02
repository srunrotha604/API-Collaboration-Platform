# Web Global Search (Step 334)

## Overview

Global search lets users quickly find workspaces, collections, and API requests from anywhere in the app. It opens as a modal dialog via **Cmd+K** (macOS) or **Ctrl+K** (Windows/Linux).

---

## Searchable Resources

| Resource | Fields searched | Scope |
|----------|----------------|-------|
| Workspaces | Name | All workspaces the user has access to (already in memory) |
| Collections | Name, description | Active (selected) workspace only |
| API Requests | Name, URL | Active workspace — first 5 collections, up to 8 results each |

**Folders are not included.** There is no efficient endpoint to search folder names cross-collection. Folders can be located by opening the relevant collection in the CollectionExplorer.

---

## Architecture

### Files

| File | Purpose |
|------|---------|
| `packages/api-client/src/collections/request.service.ts` | Added `search(workspaceId, collectionId, query)` method calling `GET /api/v1/workspaces/{wid}/collections/{cid}/requests/search` |
| `apps/web/src/lib/search/global-search.service.ts` | `runGlobalSearch(query, options)` — orchestrates all searches, groups results, respects AbortSignal |
| `apps/web/src/features/global-search/GlobalSearchDialog.tsx` | Full search dialog with input, results, keyboard navigation |
| `apps/web/src/features/global-search/GlobalSearchDialog.css` | Dialog styles (light + dark) |

### Search flow

1. User presses **Cmd+K** / **Ctrl+K** in the workspaces page — dialog opens
2. User types a query — debounced 300 ms
3. On each debounce tick:
   - Previous AbortController is aborted (cancels in-flight requests)
   - A new AbortController is created
   - `runGlobalSearch()` runs:
     - Workspace matches: synchronous, no network call (already in `WorkspaceProvider`)
     - Collection matches: `GET /api/v1/workspaces/{wid}/collections` → client-side filter
     - Request matches: `GET .../requests/search?search=...` per collection (up to 5, `Promise.all`)
   - Results are grouped and rendered

---

## Backend Search Endpoints

### Used

```
GET /api/v1/workspaces/{workspaceId}/collections/{collectionId}/requests/search
  ?search=<string>  &method=<HttpMethod>  &page=1  &pageSize=20
```

Searches requests within one collection by name or URL. Returns a paginated `RequestSearchResult`.

### Not available (gap)

| Needed for | Missing endpoint |
|------------|-----------------|
| Cross-workspace collection/request search | No global search endpoint |
| Collection search with query param | `GET /api/v1/workspaces/{id}/collections` returns all; no server-side filter |
| Folder search | No search/filter endpoint exists |

**To add global backend search**, a new endpoint would be needed, e.g.:
```
GET /api/v1/search?q=<string>&types=workspace,collection,request&workspaceId=...
```
The `GlobalSearchService` interface is designed to be swapped to use such an endpoint when available.

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| Cmd+K / Ctrl+K | Open search dialog |
| Escape | Close dialog |
| ↑ / ↓ | Navigate results |
| Enter | Open selected result |

Shortcut is registered on `window` in `AppShell` and does not conflict with browser dev tools (which use F12) or the editor (Monaco handles its own input).

---

## Navigation Behavior

When a result is selected:

| Result type | Navigation |
|-------------|-----------|
| Workspace | Switch to that workspace, navigate to Overview section |
| Collection | Switch to workspace (if different), navigate to Collections section |
| API Request | Switch to workspace (if different), navigate to Collections section |

**Limitation:** Selecting a collection or request navigates to the Collections section of the workspace but does not automatically open the specific collection or request in CollectionExplorer. Direct deep-linking within CollectionExplorer requires additional programmatic navigation support (planned for a future step).

---

## Performance and Security

- **Debounce 300 ms** — prevents search on every keystroke
- **AbortController** — each new search cancels the previous one; stale results never replace fresh ones
- **Result caps** — max 8 results per group; request search capped at first 5 collections
- **Permission-scoped** — workspace list from `WorkspaceProvider` only contains workspaces the authenticated user can access; collection/request endpoints enforce auth server-side
- **No credential exposure** — environment variables and credentials are not indexed; `WorkspaceListItem` contains only name and slug

---

## Limitations

1. **Collection/request search is scoped to the active workspace.** Cross-workspace collection search would require a backend global search endpoint.
2. **Folders are not searchable.** No efficient cross-collection folder search endpoint exists.
3. **Request search covers only the first 5 collections** in the active workspace. Workspaces with many collections may not surface all matching requests.
4. **Selecting a collection or request does not open it directly.** Navigation lands on the Collections section; the user must locate the item in CollectionExplorer.
