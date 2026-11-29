# Web — Workspace Management

**Step 323 — implemented 2026-11-29**

---

## Completed functionality

### Workspace listing
- `WorkspaceProvider` fetches all workspaces the authenticated user belongs to on mount (via `GET /api/v1/workspaces`).
- The workspace list is exposed through `useWorkspace()` to any consumer.

### Workspace selection & persistence
- The currently selected workspace ID is stored in `localStorage` under the key `apihub:selected_workspace_id`.
- On page load / browser refresh `WorkspaceProvider` reads that key and re-selects the workspace if it still exists in the list; otherwise it falls back to the first available workspace.
- When the user manually switches workspaces the new ID is immediately persisted.

### Workspace switching
- The `WorkspaceSwitcher` dropdown (from `@apihub/ui`) renders all accessible workspaces.
- Selecting a workspace calls `setSelectedWorkspaceId`, persists to localStorage, and resets the active section to `"overview"` so stale section views are cleared.
- If the persisted workspace has been deleted or is no longer accessible, the provider silently falls back to the first available workspace.

### Workspace creation
- Clicking "+ Create workspace" in the switcher or the empty-state CTA opens `CreateWorkspaceModal`.
- On success the new workspace is immediately selected and the list reloaded.
- Backend endpoint: `POST /api/v1/workspaces`.

### Workspace details (overview)
- `WorkspaceOverview` renders name, slug, creation date, member count, and quick-action cards.
- Loading, error, and empty states are all handled.

### Workspace editing (rename)
- For users with `Owner` or `Admin` role an **Edit workspace** button appears in the overview header.
- Clicking it opens `EditWorkspaceModal` (inline on the workspaces page) with the current name pre-filled.
- On save the workspace list is reloaded so the new name propagates everywhere.
- Backend endpoint: `PUT /api/v1/workspaces/{id}`.

### Workspace deletion
- Available only to the workspace `Owner` (enforced both client-side via `currentRole` and server-side).
- Located in the **Settings → Danger zone** section of `WorkspaceSettings`.
- Requires confirmation via `ConfirmDialog` (destructive variant) before the API call is made.
- After deletion the workspace list is reloaded and the active section resets to `"overview"`.
- Backend endpoint: `DELETE /api/v1/workspaces/{id}`.

### Workspace settings section
- Accessible via the sidebar navigation item **Settings**.
- Renders `WorkspaceSettings` which contains:
  - Rename form (Owner/Admin only), with inline success/error feedback.
  - Read-only info panel (slug, ID, creation date).
  - Danger zone with delete button (Owner only).

---

## State management

### WorkspaceProvider
Location: `apps/web/src/providers/WorkspaceProvider.tsx`

| State | Description |
|---|---|
| `workspaces` | List of `WorkspaceListItem` for the current user |
| `selectedWorkspaceId` | ID of the active workspace; persisted to localStorage |
| `selectedWorkspace` | Derived: the matching `WorkspaceListItem` or `null` |
| `loading` | True while the initial list fetch is in flight |
| `error` | Non-null when the list fetch fails |
| `members` | Members of the selected workspace (auto-reloaded on selection change) |
| `currentMembership` | The current user's membership record |
| `currentRole` | The current user's role string (`"Owner"`, `"Admin"`, `"Member"`) |

### Workspace-specific data invalidation
When the selected workspace changes:
- `members` is re-fetched automatically via `useEffect([selectedWorkspaceId])`.
- Other sections (collections, environments, history) fetch their own data on render based on `selectedWorkspace`, so stale data from the previous workspace is never shown.

---

## Backend endpoint integration

| Operation | Method | Path |
|---|---|---|
| List workspaces | `GET` | `/api/v1/workspaces` |
| Get workspace | `GET` | `/api/v1/workspaces/{id}` |
| Create workspace | `POST` | `/api/v1/workspaces` |
| Update workspace | `PUT` | `/api/v1/workspaces/{id}` |
| Delete workspace | `DELETE` | `/api/v1/workspaces/{id}` |
| List members | `GET` | `/api/v1/workspaces/{id}/members` |

Authorization is enforced by the backend:
- `PUT` and `DELETE` reject non-owner/non-admin callers with `403 Forbidden`.
- The frontend additionally hides the edit button and delete zone based on `currentRole`, but this is a UX convenience only.

Error handling:
- `404` → workspace deleted or inaccessible → list reloads, selection falls back gracefully.
- `403` → operation rejected → error message shown to the user.
- `400` (validation) → error message shown inline.

---

## Remaining limitations

1. **Description field** — the backend `Workspace` model has a `description` field but `UpdateWorkspaceRequest` only accepts `name`. The frontend reflects this: no description editing until the backend DTO is extended.
2. **Workspace icon / avatar** — no visual differentiator between workspaces; will be added in a later phase.
3. **Collections, Environments, Members, Invitations sections** — these sidebar sections are stubbed with "coming soon" content and will be implemented in Steps 324+.
4. **Real-time workspace updates** — workspace renames or deletions by other members are not yet reflected without a manual refresh (SignalR wiring for workspace-level events is planned for a later step).
5. **Leave workspace** — the backend exposes `DELETE /api/v1/workspaces/{id}/members/me` but the web UI does not yet surface a "Leave workspace" action for non-owner members.

---

## Build result

See the CI run / local `npm run build --workspace=@apihub/web` output for the specific build result. The implementation uses only existing backend endpoints and shared packages (`@apihub/api-client`, `@apihub/types`, `@apihub/ui`) with no new external dependencies.
