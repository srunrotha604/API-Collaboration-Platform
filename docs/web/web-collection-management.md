# Web — Collection Management: Collections, Folders, and Request Navigation

**Step 325 — implemented 2026-11-29**

---

## 1. Existing functionality (pre-step)

- `collectionService` in `@apihub/api-client` had `list`, `create`, `getFolders`, `createFolder`, `delete`, `deleteFolder`.
- `requestService` had `listRoot`, `listByFolder`, `create`, `getById`, `update`, `delete`.
- The Collections section in `workspaces/page.tsx` was a "coming soon" stub.
- `CollectionAnalyticsDashboard` existed as a separate analytics component (unchanged).

---

## 2. Implemented changes

| File | Change |
|---|---|
| `packages/types/src/collection.ts` | Made `createdByUserId` optional on `CollectionFolder` — the `/tree` endpoint (used for the explorer) does not include this field |
| `packages/api-client/.../collection.service.ts` | Added `getById`, `update`, `updateFolder` methods to match backend `PUT /{id}` endpoints |
| `features/collections/CollectionExplorer.tsx` | New full-featured collection explorer component |
| `features/collections/CollectionExplorer.css` | Explorer styles with dark mode support |
| `app/workspaces/page.tsx` | Replaced "coming soon" stub with `<CollectionExplorer workspaceId={...} />` |

---

## 3. Collection and folder behavior

### Collections
- **List** — loaded on mount from `GET /api/v1/workspaces/{id}/collections`
- **Create** — inline form at the bottom of the tree with name and optional description
- **Rename** — double-click name or click pencil icon → inline input → Enter to save, Escape to cancel
- **Delete** — trash icon → `ConfirmDialog` confirmation → `DELETE /api/v1/workspaces/{id}/collections/{id}`

### Folders (nested)
- **Tree** — loaded via `GET .../folders/tree` on first collection expand; returns full nested tree in one call
- **Create** — click folder-plus icon on a collection or parent folder → inline form
- **Rename** — double-click name or pencil icon → inline edit
- **Delete** — trash icon → confirmation
- **Nesting** — backend supports `parentFolderId`; the tree response includes recursive `children`. Unlimited depth is rendered via recursive `renderFolders`.

### Lazy loading strategy
- Collection content (folder tree + root requests) is loaded the first time a collection is expanded.
- Folder contents (requests) are loaded the first time a folder is expanded.
- Once loaded, content is cached in component state for the session — no re-fetching on collapse/expand.

---

## 4. Request navigation behavior

- **Root requests** — displayed under the collection header, above folders
- **Folder requests** — displayed when the folder is expanded
- **Selection** — clicking a request highlights it and shows a preview pane on the right
- **Preview pane** — shows request name, method badge, URL, collection name, and last-updated timestamp
- **Persistence** — selection is in-memory component state; it clears on workspace switch or page refresh (full editor with URL-based navigation in Step 326)
- **Invalid/deleted requests** — handled implicitly; a deleted request is removed from state immediately after the `DELETE` call

### Create request
A modal form with three fields:
- Name (required)
- Method (select: GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS)
- URL (optional, defaults to `https://`)

Request is added to root or to a specific folder depending on which "+ New request" button was clicked.

---

## 5. Backend integration

| Operation | Method | Path |
|---|---|---|
| List collections | `GET` | `/api/v1/workspaces/{id}/collections` |
| Create collection | `POST` | `/api/v1/workspaces/{id}/collections` |
| Update collection | `PUT` | `/api/v1/workspaces/{id}/collections/{id}` |
| Delete collection | `DELETE` | `/api/v1/workspaces/{id}/collections/{id}` |
| Get folder tree | `GET` | `/api/v1/workspaces/{id}/collections/{id}/folders/tree` |
| Create folder | `POST` | `/api/v1/workspaces/{id}/collections/{id}/folders` |
| Update folder | `PUT` | `/api/v1/workspaces/{id}/collections/{id}/folders/{id}` |
| Delete folder | `DELETE` | `/api/v1/workspaces/{id}/collections/{id}/folders/{id}` |
| List root requests | `GET` | `/api/v1/workspaces/{id}/collections/{id}/requests/root` |
| List requests by folder | `GET` | `/api/v1/workspaces/{id}/collections/{id}/requests/folder/{folderId}` |
| Create request | `POST` | `/api/v1/workspaces/{id}/collections/{id}/requests` |
| Delete request | `DELETE` | `/api/v1/workspaces/{id}/collections/{id}/requests/{id}` |

**No new endpoints were invented.** `update` and `updateFolder` on `collectionService` were the only api-client additions.

---

## 6. Known limitations

1. **Request editor stub** — selecting a request shows only a preview (name, method, URL). Full editing (headers, body, params, auth) is in Step 326.
2. **Move requests** — backend supports `PATCH /{id}/move` but the UI has no drag-and-drop or "move to folder" action yet.
3. **Duplicate requests** — backend supports `POST /{id}/duplicate` but no UI action exists yet.
4. **Search/filter** — backend supports `GET /search?search=&method=` but the explorer has no filter input yet.
5. **Real-time updates** — collection changes by other workspace members are not reflected without a page refresh (SignalR wiring deferred).
6. **Reorder** — backend supports `PATCH /{id}/reorder` but items are displayed in creation order only.
7. **Description editing** — collection and folder descriptions can be set at creation but are not editable via the rename UI (only name is updated on rename).
8. **Large collections** — no pagination; `listRoot` and `listByFolder` return all items. The backend paginated `GET /` endpoint is not used by the explorer.

---

## 7. Build result

`npm run build --workspace=@apihub/web` — passed, 0 errors, 11 static routes including `/workspaces`.
