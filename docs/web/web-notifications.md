# Web Notifications — Step 332

Covers the in-app notification center, real-time delivery via SignalR, browser notifications, and preferences. All features reuse the existing backend notification system — no second architecture is introduced.

---

## Architecture

```
Backend WorkspaceNotificationService
  ↓  REST  (GET/PATCH /api/v1/workspaces/{id}/notifications/*)
  ↓  SignalR  ("WorkspaceNotificationReceived" pushed to user)

apps/web/src/providers/NotificationProvider.tsx
  → useNotifications()   (state, actions, browser-notif support)

apps/web/src/features/notifications/NotificationPanel.tsx
  → NotificationBell     (header bell with badge + dropdown panel)

apps/web/src/components/layout/WebHeader.tsx
  → <NotificationBell /> placed in the right header actions

apps/web/src/app/workspaces/page.tsx
  → <NotificationProvider> wraps the app shell
    (inside RealtimeProvider so the SignalR connection is available)
```

---

## Backend API endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/workspaces/{id}/notifications?page=&pageSize=` | List notifications (paginated, most-recent first) |
| `PATCH` | `/api/v1/workspaces/{id}/notifications/{notifId}/read` | Mark one notification as read |
| `PATCH` | `/api/v1/workspaces/{id}/notifications/read-all` | Mark all as read |

Delete is not supported by the backend and is not exposed in the UI.

Notifications are scoped to the authenticated user and the specified workspace.

---

## Real-time delivery

The backend `WorkspaceNotificationService` pushes the event `WorkspaceNotificationReceived` directly to the recipient user via SignalR (not to the workspace group, so other members never see each other's notifications).

`NotificationProvider` subscribes to `WorkspaceNotificationReceived` on the shared `HubConnection` from `RealtimeProvider`. On receiving an event:

1. The ID is checked against `loadedIdsRef` (a `Set<string>`) to prevent duplicates from reconnection replays.
2. If new, the notification is prepended to the list and the ID is added to the set.
3. If browser notifications are granted and enabled, a `Notification` is created with `silent: true`.

The initial list is fetched via REST on workspace selection (page 1, up to 50 items). The same set is used as a replay guard so REST-fetched IDs are never re-added from SignalR.

---

## Notification center

`NotificationBell` renders in the `WebHeader` right-action bar.

**Bell button**
- Shows a filled bell icon when there are unread notifications.
- Displays a red badge with the unread count (capped at "99+").
- Toggles the notification panel on click.

**Notification panel**
- Opens as a positioned dropdown below the bell.
- Closes on outside pointer-down or Escape.
- Max height 480 px with internal scroll.

**Panel header**
- "Mark all read" button — calls `PATCH /read-all` and updates state optimistically.
- Reload button — re-fetches the list.

**Notification row**
- Unread rows have an indigo dot and highlight on hover/focus.
- Clicking an unread row calls `PATCH /{id}/read` and marks it read optimistically.
- Shows the notification message, optional resource-type badge, and relative timestamp.
- Read rows are displayed in a muted style.

**States**
- Loading spinner text while fetching.
- Error message on fetch failure.
- Empty state illustration when there are no notifications.

---

## Browser notifications

`NotificationProvider` exposes:

| Value / function | Purpose |
|---|---|
| `browserPermission` | Current `Notification.permission` — `"default"`, `"granted"`, `"denied"`, or `"unsupported"` |
| `browserNotificationsEnabled` | User's opt-in preference, persisted in `localStorage` at `apihub:notif:browser-enabled` |
| `requestBrowserPermission()` | Calls `Notification.requestPermission()` — **must be initiated by user action** |
| `setBrowserNotificationsEnabled(bool)` | Toggle preference without requesting permission again |

A banner is shown at the top of the notification panel:

- **`"default"`** — prompts with an "Enable" button that triggers `requestBrowserPermission()`. Never called automatically on page load.
- **`"granted"`** — shows an On/Off toggle so the user can opt out without revoking browser permission.
- **`"denied"`** or **`"unsupported"`** — banner hidden.

Browser notifications use `tag: notificationId` to prevent OS-level duplicates.

**Sensitive content**: browser notification previews include only the `message` field from the backend. `actorUserId`, `resourceId`, and other fields are not included in the browser notification body.

---

## Notification preferences

Stored in `localStorage` only (client preference, no server round-trip):

| Key | Type | Default | Meaning |
|---|---|---|---|
| `apihub:notif:browser-enabled` | `"true"` / `"false"` | `false` | Whether to fire browser notifications when permission is granted |

Notification sounds and category filters are not currently supported — no corresponding backend fields exist.

---

## Security

- **User isolation**: the backend filters `WorkspaceNotifications` by both `WorkspaceId` and `UserId`. Clients never receive another user's notification data.
- **SignalR targeting**: the `WorkspaceNotificationReceived` event is pushed to `hubContext.Clients.User(userId)` — routed to the individual user, not the workspace group.
- **Account switch**: `NotificationProvider` watches `user` from `AuthProvider`. On logout `user` becomes null, the notification list is cleared and the workspace ref is reset. Notifications from one account never appear after switching accounts.
- **Reconnection guard**: the `loadedIdsRef` set prevents the same notification appearing twice after a SignalR reconnect.
- **Browser previews**: `message` only — no tokens, secrets, or sensitive IDs in notification bodies.

---

## api-client service

```ts
// packages/api-client/src/workspaces/workspace-notification.service.ts
workspaceNotificationService.list(workspaceId, page, pageSize)
workspaceNotificationService.markAsRead(workspaceId, notificationId)
workspaceNotificationService.markAllAsRead(workspaceId)
```

Exported from `@apihub/api-client` and from `apps/web/src/lib/api.ts` as `workspaceNotificationService`.

---

## Limitations

- Only the most recent 50 notifications per workspace are shown (no pagination in the panel).
- Delete-notification is not supported — no backend endpoint exists.
- Notification sounds are not supported.
- Notification category filtering is not supported.
- Browser notification click-to-navigate is not implemented (the Web Notifications `click` event would require storing the workspace/resource URL at creation time, which the current backend `message` field does not include).
- Notifications are workspace-scoped — the panel shows only notifications for the selected workspace. Cross-workspace aggregation is not supported.
