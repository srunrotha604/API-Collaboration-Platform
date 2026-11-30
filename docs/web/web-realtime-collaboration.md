# Web App — Real-Time Collaboration

> Step 331 — 2026-11-29

---

## Overview

The web app uses SignalR (WebSocket with Long Polling fallback) to receive live workspace events from the backend. Changes made by any workspace member are reflected in the UI without a page reload. A single shared connection is maintained for the duration of an authenticated session.

---

## Architecture

```
AuthProvider (global)
  WorkspaceProvider (workspace page)
    RealtimeProvider (workspace page)
      AppShell
        WebHeader  ← presence avatars, connection dot
        CollectionExplorer  ← subscribes to all 12 sync events
```

### Key files

| File | Purpose |
|---|---|
| `src/lib/signalr/workspace-connection.ts` | Builds `HubConnection` with `accessTokenFactory` and exponential backoff reconnect |
| `src/lib/signalr/workspace-manager.ts` | `WorkspaceConnectionManager` — `connect`, `join`, `leave`, `disconnect`, `restoreWorkspaces` on reconnect |
| `src/lib/signalr/workspace-sync.ts` | Low-level `joinWorkspace` / `leaveWorkspace` hub invocations |
| `src/lib/signalr/realtime-event-types.ts` | TypeScript DTOs matching backend `Modules/Realtime/DTOs/*.cs` |
| `src/providers/RealtimeProvider.tsx` | React context — connection lifecycle, presence state, `useRealtime()` hook |
| `src/components/sync/ConnectionStatusBar.tsx` | `ConnectionStatusBar` (banner) and `ConnectionStatusDot` (inline dot) |
| `src/features/collections/CollectionExplorer.tsx` | Subscribes to all 12 workspace events |
| `src/components/layout/WebHeader.tsx` | Shows connection dot and online member avatars |

---

## SignalR Connection Lifecycle

### Connect
`RealtimeProvider` creates a `WorkspaceConnectionManager` with a live token factory:

```ts
new WorkspaceConnectionManager(() =>
  tokenManager.getAccessToken().then((t) => t ?? "")
)
```

The factory is called on every reconnect attempt, so an auto-refreshed access token is always used. The backend reads the token from the `access_token` query string (required for WebSocket connections).

Connection begins immediately after the user is authenticated (`user` becomes non-null in `AuthProvider`).

### Disconnect
On logout (`user` becomes null), `RealtimeProvider` calls `manager.disconnect()`, clears all state, and sets `connectionStatus` to `"disconnected"`.

### Workspace join / leave
`RealtimeProvider` watches `selectedWorkspaceId` from `WorkspaceProvider`. When the user switches workspaces:
1. `manager.leave(prevId)` — removes the previous workspace group subscription
2. Online users are cleared
3. `manager.join(nextId)` — joins the new workspace group and seeds the presence list via `GetOnlineUsers`

If the connection is not yet established when `join` is called, the workspace ID is queued in `WorkspaceConnectionManager.workspaceIds`. On `onreconnected`, `restoreWorkspaces()` re-joins all queued workspaces.

### Reconnect
`HubConnection` uses exponential backoff: 0 ms → 2 s → 5 s → 10 s → 15 s → 30 s (capped). After 10 consecutive failures, reconnect stops and `connectionStatus` becomes `"disconnected"`.

On reconnect, `CollectionExplorer` calls `load()` to fetch the current collections list, ensuring no events were missed while disconnected.

### Expired authentication
`accessTokenFactory` calls `tokenManager.getAccessToken()` on each reconnect. If the access token is near expiry, `TokenManager` auto-refreshes it. If the refresh token is expired, the factory throws and reconnect fails; `AuthProvider`'s `onUnauthorized` handler redirects to `/login?session=expired`.

---

## Presence

The hub sends `UserJoined` / `UserLeft` events to all group members when a user's connection state changes.

`RealtimeProvider` subscribes to these events and maintains `onlineUsers: PresenceUserPayload[]`. The list is seeded by `GetOnlineUsers` after `JoinWorkspace`, then updated incrementally. On workspace switch, the list is cleared and reseeded.

**WebHeader** renders up to 4 presence avatars for workspace members who are online (excluding the current user). A `+N` overflow badge is shown when there are more.

**Connection status dot** in the header:
- Green pulse — connected
- Amber pulse — connecting / reconnecting
- Grey — disconnected

The `ConnectionStatusBar` banner (shown below the header area in components that include it) displays a human-readable label for non-connected states.

---

## Collection / Request Synchronization

`CollectionExplorer` subscribes to all 12 server-push events within a `useEffect` that depends on `connection`. When `connection` changes (login/logout), handlers are cleaned up and re-registered.

Each handler validates `evt.workspaceId === workspaceId` before mutating state, preventing cross-workspace pollution.

### Event handling matrix

| Event | Action |
|---|---|
| `CollectionCreated` | Append to `collections` state if not already present |
| `CollectionUpdated` | Patch `name` / `description` in `collections` and `selected.collectionName` |
| `CollectionDeleted` | Remove from `collections`, clear `data[id]`, clear selection if affected |
| `FolderCreated` | Insert into folder tree via `insertFolderInTree` if collection is loaded |
| `FolderUpdated` | Patch folder `name` via `updateFolderInTree` |
| `FolderMoved` | Force-reload collection tree from server (`reloadCollectionContent`) if expanded |
| `FolderDeleted` | Remove subtree via `removeFolderFromTree`; prune `folderRequests`; clear selection if request was in deleted folder |
| `RequestCreated` | Append to `rootRequests` or the matching `folderRequests[folderId]` |
| `RequestUpdated` | Patch `name`, `method`, `url`, `updatedAt` in list; patch `selected.request` if affected |
| `RequestDeleted` | Remove from all lists; clear selection if affected |
| `RequestMoved` | Force-reload collection from server if expanded (location change is non-trivial) |
| `RequestReordered` | Reorder `rootRequests` or `folderRequests[folderId]` by the `orderedRequestIds` array |

Events for unloaded collections are ignored — data will be fresh when the user expands the collection.

### On reconnect
`CollectionExplorer` registers `connection.onreconnected(() => void load())`. This refetches the collections list to catch any changes made while disconnected. Expanded collection content is marked as needing a reload on next interaction.

---

## Conflict Handling

The web app applies a **last-writer-wins** strategy for server-push events affecting list metadata (name, method, URL). There is no optimistic concurrency in the web app's collection explorer — all mutations go through the backend before the UI is updated.

Events with an older `updatedAt` than the current local value could theoretically cause regressions (e.g., two rapid renames in quick succession). This is an accepted limitation; the server is authoritative and the data will converge after the next reload.

The request execution pane (`RequestExecutionPane`) is unaffected by `RequestUpdated` events — it manages its own state independently. `RequestDeleted` clears the selection, discarding any unsaved execution state (URL, headers, body in the execution pane). The web app does not yet have a request editor with unsaved definition changes (Step 326 is pending).

---

## Security

| Concern | Mitigation |
|---|---|
| Unauthorized workspace group access | `JoinWorkspace` on the hub calls `authorizationService.CanViewAsync` — only workspace members can subscribe |
| Removed member still receiving events | `OnDisconnectedAsync` removes all group memberships; re-joining after removal fails the authorization check |
| Sensitive environment values | Environment variable values are never included in collaboration events |
| Cross-workspace event leakage | Each client handler checks `evt.workspaceId === workspaceId` before mutating state |
| Stale connection with expired token | `accessTokenFactory` refreshes the token on each reconnect; a failed refresh triggers logout |

---

## Connection UX States

| `connectionStatus` | Meaning | UI |
|---|---|---|
| `"connected"` | WebSocket is live; events are flowing | Green dot in header |
| `"connecting"` | Initial connect attempt in progress | Amber pulsing dot + banner |
| `"reconnecting"` | Lost connection; retrying | Amber pulsing dot + banner |
| `"disconnected"` | Reconnect attempts exhausted (or logged out) | Grey dot |

The app does not display users as "fully synchronized" just because the socket is connected — a reconnect triggers an explicit data reload.

---

## Known Limitations

1. **FolderMoved / RequestMoved triggers a full collection reload** — a targeted move would be more efficient but adds complexity; the full reload is correct.
2. **No `folderRequests` reload on reconnect** — after reconnect, expanded folder request lists may show stale data until the user collapses and re-expands the folder.
3. **Presence is in-memory only** — if the server restarts, all presence is cleared and rebuilt from active connections. No persistence.
4. **No typing / editing indicators** — the hub supports `StartTyping`, `StartEditing`, etc., but the web app does not yet display these (Step 326 request editor is pending).
5. **At most 10 reconnect attempts** — after that, the user sees "Disconnected" and must refresh the page. A manual reconnect button is not currently provided.
6. **Request editor unsaved changes** — `RequestDeleted` clears the execution pane selection without warning. Once the request editor (Step 326) is built, it should detect deletion events and prompt the user to save their work.
