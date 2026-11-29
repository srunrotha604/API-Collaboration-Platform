# Web — Collection Management: Collections, Folders, and Request Navigation

**Step 325 — implemented 2026-11-29**

---

## 1. Existing functionality (pre-step)

- `collectionService` in `@apihub/api-client` had `list`, `create`, `getById`, `update`, `getFolders`, `createFolder`, `updateFolder`, `delete`, `deleteFolder`.
- `requestService` had `listRoot`, `listByFolder`, `create`, `getById`, `update`, `delete`.
- The Collections section in `workspaces/page.tsx` was a "coming soon" stub.
- `CollectionAnalyticsDashboard` existed as a separate analytics component (unchanged).

---

## 2. Implemented changes

| File | Change |
|---|---|
| `packages/types/src/collection.ts` | Made `createdByUserId` optional on `CollectionFolder` — the `/tree` endpoint does not include this field |
| `packages/api-client/.../collection.service.ts` | Added `getById`, `update`, `updateFolder` methods |
| `features/collections/CollectionExplorer.tsx` | Full collection explorer with URL navigation, search, and CRUD |
| `features/collections/CollectionExplorer.css` | Explorer styles including search bar, with dark mode support |
| `app/workspaces/page.tsx` | Replaced "coming soon" stub with `<CollectionExplorer key={workspaceId} workspaceId={...} />` |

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
- **Nesting** — backend supports `parentFolderId`; the tree response includes recursive `children`. Unlimited depth rendered via recursive `renderFolders`.

### Lazy loading strategy
- Collection content (folder tree + root requests) is loaded the first time a collection is expanded.
- Folder contents (requests) are loaded the first time a folder is expanded.
- Once loaded, content is cached in component state for the session.

---

## 4. Request navigation behavior

- **Root requests** — displayed under the collection header, above folders
- **Folder requests** — displayed when the folder is expanded
- **Selection** — clicking a request highlights it, shows a preview pane, and writes `?cid=<collectionId>&request=<requestId>` to the URL
- **URL persistence** — selection survives browser refresh; on mount, `requestService.getById` is called with URL params to restore the selection
- **Invalid/deleted requests** — if `getById` returns 404 or the collection is not in the workspace, URL params are cleared silently
- **Cross-workspace protection** — `key={workspaceId}` on `CollectionExplorer` forces a full remount on workspace switch. The mount-time URL restore will reject params from the old workspace (wrong workspaceId → 404 → params cleared)
- **Preview pane** — shows request name, method badge, URL, collection name, and last-updated timestamp
- **Full editor** — URL-based navigation is established here; full editing (headers, body, params, auth) is in Step 326

### Create request
A modal form with three fields: name (required), method (select), URL (optional).
Request is added to root or to a specific folder depending on which "+ New request" button was clicked.

---

## 5. Search/filter behavior

- A search input at the top of the tree filters the visible collection list.
- **Collection shown** if its name matches, OR if any of its already-loaded requests match by name, method, or URL.
- **Requests shown** within expanded collections are also filtered when a query is active.
- Unloaded collection content (not yet expanded) cannot be searched — collection is hidden unless its name matches.
- Clearing the input restores the full tree.

---

## 6. Backend integration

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
| Get request by ID | `GET` | `/api/v1/workspaces/{id}/collections/{id}/requests/{id}` |
| Create request | `POST` | `/api/v1/workspaces/{id}/collections/{id}/requests` |
| Delete request | `DELETE` | `/api/v1/workspaces/{id}/collections/{id}/requests/{id}` |

---

## 7. Remaining limitations

1. **Request editor stub** — selecting a request shows a preview pane only (name, method, URL). Full editing in Step 326.
2. **Move requests** — backend supports `PATCH /{id}/move` but no drag-and-drop or "move to folder" UI yet.
3. **Duplicate requests** — backend supports `POST /{id}/duplicate` but no UI action exists.
4. **Search unloaded content** — client-side search only filters already-loaded collections/requests. Backend search endpoint (`GET /requests?search=`) not used.
5. **Real-time updates** — collection changes by other workspace members not reflected without page refresh (SignalR deferred).
6. **Reorder** — backend supports `PATCH /{id}/reorder` but items are displayed in creation order only.
7. **Description editing** — collection and folder descriptions are settable at creation; inline rename only updates the name.
8. **Large collections** — no pagination; `listRoot` and `listByFolder` return all items.

---

## 8. Build result

`npm run build --workspace=@apihub/web` — passed, 0 errors, 11 static routes including `/workspaces`.
