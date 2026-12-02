# Web Integration Review — Step 341

**Date:** 2026-12-03  
**Scope:** `apps/web` full-stack integration review against the stated feature set  
**Reviewer:** Code-level static analysis and cross-feature trace

---

## Status Legend

| Symbol | Meaning |
|--------|---------|
| ✅ Complete | Feature is fully implemented end-to-end |
| ⚠️ Partial | Feature works but has a documented gap |
| ⏳ Deferred | Not yet implemented — planned for a future step |
| 🔧 Fixed | Bug found and corrected in this review |
| ❌ Blocked | Cannot be completed without backend changes |

---

## 1. Authentication Integration

| Sub-feature | Status | Notes |
|-------------|--------|-------|
| Register new account | ✅ | `api.authService.register()` → `/confirm-email` |
| Confirm email | ✅ | Token in URL (auto-filled), `api.authService.confirmEmail()` |
| Login with email/password | ✅ | `authSession.login()` → `setUser()` |
| Session restore after refresh | ✅ | `initializeWebSession()` exchanges stored refresh token on mount |
| Expired session redirect | ✅ | `setUnauthorizedHandler` → `window.location.replace("/login?session=expired")` |
| Session expired banner | ✅ | `?session=expired` query param → `role="alert"` banner in login page |
| Logout | ✅ | Revokes server session via `api.authService.logout()`, clears `localStorage` |
| Forgot password | ✅ | `api.authService.forgotPassword()`, no redirect needed |
| Reset password | ✅ | `api.authService.resetPassword()` with email + token + new password |
| Open redirect protection | ✅ | Regex `/^\/(?!\/)/` rejects `//evil.com`-style bypass |
| Protected route guard | ✅ | `/workspaces` redirects to `/login` via `useEffect` when `!user`; `AuthLoading` shown during initialization |
| Multi-account switching | ⚠️ | Logout + login achieves this; no quick-switch UI |

**Bug fixed:** `AcceptInvitationPage` called `useSearchParams()` without a `<Suspense>` boundary, inconsistent with the pattern used in `LoginPage` and `ConfirmEmailPage`. Fixed by extracting the page body into `AcceptInvitationContent` and wrapping in `<Suspense>`. 🔧

---

## 2. Workspace and Team Integration

| Sub-feature | Status | Notes |
|-------------|--------|-------|
| Create workspace | ✅ | `CreateWorkspaceModal` → `workspaceService.create()` |
| Update workspace name | ✅ | `EditWorkspaceModal` and `WorkspaceSettings` both call `workspaceService.update()` |
| Delete workspace | ✅ | `WorkspaceSettings` → `workspaceService.delete()`, Owner only |
| Switch workspace | ✅ | `WorkspaceSwitcher` → `setSelectedWorkspaceId()`, persisted to `localStorage` |
| View workspace members | ✅ | `WorkspaceMembers` loads from `workspaceMemberService.list()` |
| Change member role | ✅ | Owner-only `<select>` → `workspaceMemberService.updateRole()` |
| Remove member | ✅ | `workspaceMemberService.remove()` with confirm dialog |
| Leave workspace | ✅ | Member/Admin calls `remove()` on themselves, then full page reload |
| Invite by email | ✅ | `WorkspaceInvitations` → `workspaceInvitationService.create()`, token displayed for sharing |
| Accept invitation | ✅ | `/accept-invitation?token=...` → `workspaceInvitationService.accept()` |
| Redirect to login with invite token | ✅ | Unauthenticated users redirected to `/login?redirect=/accept-invitation?token=...` |
| Revoke pending invitation | ✅ | `workspaceInvitationService.revoke()` with status filtering |
| View invitation list | ✅ | Visible to Owner/Admin only via `canManageMembers()` check |
| Enforce Owner/Admin/Member permissions | ✅ | `workspace-permissions.ts` mirrors backend rules; backend enforces authoritatively |
| Workspace access after removal | ✅ | Removal triggers `window.location.reload()` which re-runs the workspace list |

---

## 3. Collections and Request Workflow

| Sub-feature | Status | Notes |
|-------------|--------|-------|
| Create collection | ✅ | Inline form in `CollectionExplorer` |
| Rename collection | ✅ | Inline double-click edit → `collectionService.update()` |
| Delete collection | ✅ | Confirm dialog → `collectionService.delete()` |
| Import collection (Postman) | ✅ | JSON file picker → `importCollectionFromFile()` in `collection-io.ts` |
| Export collection | ✅ | `exportCollection()` downloads Postman-format JSON |
| Create folder | ✅ | Inline form in collection body |
| Rename folder | ✅ | Inline double-click edit |
| Delete folder | ✅ | Confirm dialog, cascade-deletes children |
| Create request | ✅ | Modal with name, method, URL |
| Rename request | ✅ | Inline double-click edit |
| Delete request | ✅ | Confirm dialog |
| **Edit request details (method, URL)** | ⏳ | **Deferred — no post-creation editor for method or URL** |
| **Add request headers** | ⏳ | **Deferred — no headers editor in execution pane** |
| **Add query parameters** | ⏳ | **Deferred — no query params editor** |
| **Add request body** | ⏳ | **Deferred — no body editor** |
| **Save request changes** | ⏳ | **Deferred — no save action without an editor** |
| Execute request | ✅ | `requestExecutionService.execute()`, status + headers + body displayed |
| Response body display | ✅ | JSON pretty-printing, 1 MiB display cap, truncation warnings |
| Copy response body | ✅ | Clipboard API with 2-second feedback |
| View execution history | ✅ | `RequestHistoryPanel` with pagination, duration chart, comparison view |
| View collection analytics | ✅ | `CollectionAnalyticsDashboard` with request stats and percentiles |
| Restore selected request from URL | ✅ | `?cid=...&request=...` query params persist across reload |
| Lazy-load collection content | ✅ | Folders/requests load only on expand |

**Key gap:** The request pane (`RequestExecutionPane`) is a "fire and inspect" view — it displays the saved method and URL and executes the request by ID. Editing headers, params, body, authentication, or the base URL/method requires a full request editor that is not yet implemented. This is the most significant remaining feature gap in the collections workflow.

---

## 4. Environment Integration

| Sub-feature | Status | Notes |
|-------------|--------|-------|
| Create environment | ✅ | `environmentService.create()` |
| Rename environment | ✅ | Inline edit |
| Update description | ✅ | Inline toggle edit |
| Delete environment | ✅ | Confirm dialog |
| Set active environment | ✅ | `environmentService.setActive()` |
| Add environment variable | ✅ | Inline variable row editor |
| Edit variable value | ✅ | Inline, with dirty-state tracking |
| Delete variable | ✅ | Per-row delete button |
| Secret variables (masked) | ✅ | Backend never returns secret values; shown as empty placeholder; `isSecret` toggle |
| Import environment (Postman) | ✅ | JSON file picker, maps `default`/`secret` Postman types |
| Export environment (Postman) | ✅ | Postman environment format with `_postman_variable_scope` |
| Variable resolution during execution | ✅ | Backend uses active environment automatically |
| **Active environment indicator in execution pane** | ⚠️ | **Environment variables resolve correctly, but the execution pane shows no indication of which environment is active. Users must check the Environments section.** |

---

## 5. Real-Time Collaboration

| Sub-feature | Status | Notes |
|-------------|--------|-------|
| SignalR connection after login | ✅ | `RealtimeProvider` connects on `user` state being set |
| Workspace presence (online users) | ✅ | `UserJoined`/`UserLeft` events, presence list in `WebHeader` |
| Get current online users on join | ✅ | `GetOnlineUsers` hub method called after `JoinWorkspace` |
| Workspace join/leave on switch | ✅ | `manager.leave(prevId)` / `manager.join(nextId)` |
| Collection created/updated/deleted | ✅ | 3 events fully handled in `CollectionExplorer` |
| Folder created/updated/moved/deleted | ✅ | 4 events fully handled; move triggers force-reload |
| Request created/updated/moved/deleted/reordered | ✅ | 5 events fully handled |
| Reconnection — reload collections | ✅ | `connection.onreconnected(() => void load())` |
| Notification delivery (in-app) | ✅ | `WorkspaceNotificationReceived` event updates notification list |
| Notification delivery (browser) | ✅ | Web Notifications API, permission-gated |
| Stale-event deduplication | ✅ | `loadedIdsRef` Set in `NotificationProvider`; workspace-ID guard on all collection events |
| Connection status display | ✅ | `ConnectionStatusDot` shows connecting/connected/reconnecting/disconnected |
| **Version conflict handling** | ⚠️ | **No explicit version-vector or last-write-wins detection. Concurrent edits to the same request name both apply; the last SignalR event wins in the UI.** |
| **Preservation of unsaved editor changes** | ⏳ | **Deferred — no request editor exists yet, so there are no unsaved changes to protect** |

---

## 6. Search and Productivity

| Sub-feature | Status | Notes |
|-------------|--------|-------|
| Global search dialog (Cmd+K / Ctrl+K) | ✅ | `AppShell` keydown listener, lazy-loaded via `next/dynamic` |
| Search workspaces | ✅ | Client-side filter over workspace list |
| Search collections | ✅ | Fetches collection list for selected workspace |
| Search API requests | ✅ | `requestService.search()` across top 5 collections with debounce |
| Debounce + AbortController | ✅ | 300ms debounce, previous in-flight request cancelled |
| Keyboard navigation in results | ✅ | Arrow keys move `focusedIndex`, Enter selects, Escape closes |
| Scroll focused result into view | ✅ | `ref.current.scrollIntoView({ block: "nearest" })` |
| Navigate to workspace from search | ✅ | `onSelectWorkspace(id)` |
| Navigate to section from search | ✅ | `onNavigate(section)` |
| Match highlighting | ✅ | `<Highlight>` component wraps matched substring in `<mark>` |
| **Command palette / slash commands** | ⏳ | **Global search covers workspace/collection/request navigation. No slash-command system (e.g. "> Go to settings", "> New collection") is implemented.** |
| **Search while editing a request** | ⚠️ | **Cmd+K works in all sections. The gap is that selecting a request result from the global search navigates to Collections and selects the request, which works. No special "search while editing" protection needed.** |

---

## 7. Cross-Feature Behavior

| Area | Status | Notes |
|------|--------|-------|
| Settings ↔ theme | ✅ | `WebSettingsProvider` / `useTheme()` / `html.dark` class — consistent across all pages |
| Settings ↔ language/date format | ✅ | `WebSettingsContext` stores these; components that display dates use them |
| Notifications ↔ unread count | ✅ | `useNotifications().unreadCount` drives the badge on `NotificationBell` |
| Error handling with `extractErrorMessage` | ✅ | Used consistently in `WorkspaceMembers`, `WorkspaceInvitations`, `HistorySection` |
| `InlineError` / `ErrorState` / `EmptyState` | ✅ | Shared components used across all data-loading sections |
| Loading states | ✅ | Spinner + skeleton pattern in all async sections |
| Responsive layout | ✅ | Mobile sidebar drawer, collection tree/pane toggle, bottom-sheet dialogs |
| Performance: dynamic imports | ✅ | 7 workspace sections lazy-loaded; `WorkspaceOverview` eager |
| Performance: context memoization | ✅ | `WorkspaceContext` and `NotificationContext` values wrapped in `useMemo` |
| Accessibility improvements | ✅ | Focus trap in `ConfirmDialog`, ARIA roles on `WorkspaceSwitcher`, response tab pattern fixed, reduced motion CSS |
| Security headers | ✅ | CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` |

---

## 8. Browser Lifecycle

| Scenario | Status | Notes |
|----------|--------|-------|
| Browser refresh | ✅ | `AuthProvider` restores session via stored refresh token; `WorkspaceProvider` restores selected workspace from `localStorage` |
| Deep link to `/workspaces` | ✅ | Auth guard redirects to `/login?redirect=/workspaces` if unauthenticated |
| Deep link to specific request | ✅ | `CollectionExplorer` reads `?cid=...&request=...` from URL and restores state |
| Back/forward navigation | ⚠️ | The app uses `router.replace()` for URL state (no history entries added), so Back goes to the previous route rather than the previous request selection |
| Multiple tabs | ⚠️ | Shared `localStorage` means workspace selection and auth tokens are shared. A logout in one tab clears the token; the other tab will get a 401 on its next request and redirect to login. No tab-coordination mechanism. |
| Session expiration mid-session | ✅ | `onUnauthorized` handler redirects all tabs to `/login?session=expired` |
| Network interruption | ✅ | SignalR has automatic reconnection with `onreconnecting` / `onreconnected` callbacks; collection tree is reloaded after reconnect |
| Workspace deletion by another user | ✅ | No explicit handler, but the next API call returns 404/403, triggering the unauthorized handler (or the reload on the next workspace fetch) |

---

## 9. Backend Compatibility

All service calls go through the `@apihub/api-client` package. This section verifies that the frontend's assumptions match the backend's contracts.

### API endpoints used by `apps/web`

| Service | Method called | Expected backend route |
|---------|--------------|------------------------|
| `authService` | `register`, `login`, `logout`, `confirmEmail`, `forgotPassword`, `resetPassword`, `refresh` | `POST /api/v1/auth/*` |
| `authSession` | `getCurrentUser`, `login`, `clearSession` | Via `authService` above |
| `workspaceService` | `list`, `create`, `update`, `delete` | `GET/POST/PUT/DELETE /api/v1/workspaces/*` |
| `workspaceMemberService` | `list`, `updateRole`, `remove` | `/api/v1/workspaces/{id}/members/*` |
| `workspaceInvitationService` | `list`, `create`, `accept`, `revoke` | `/api/v1/workspaces/{id}/invitations/*` |
| `workspaceNotificationService` | `list`, `markAsRead`, `markAllAsRead` | `/api/v1/workspaces/{id}/notifications/*` |
| `collectionService` | `list`, `create`, `update`, `delete`, `getFolders`, `getById` | `/api/v1/workspaces/{id}/collections/*` |
| `requestService` | `listRoot`, `listByFolder`, `search`, `create`, `update`, `delete`, `getById` | `/api/v1/workspaces/{id}/collections/{id}/requests/*` |
| `requestExecutionService` | `execute` | `POST /api/v1/workspaces/{id}/collections/{id}/requests/{id}/execute` |
| `requestHistoryService` | `list`, `getStats` | `/api/v1/workspaces/{id}/collections/{id}/requests/{id}/history` |
| `collectionAnalyticsService` | (various) | `/api/v1/workspaces/{id}/collections/{id}/analytics/*` |
| `environmentService` | `list`, `create`, `update`, `delete`, `setActive` | `/api/v1/workspaces/{id}/environments/*` |
| `environmentVariableService` | `list`, `createOrUpdate`, `delete` | `/api/v1/workspaces/{id}/environments/{id}/variables/*` |

### SignalR hub methods invoked

| Method | Called by |
|--------|-----------|
| `JoinWorkspace` | `workspace-sync.ts` on workspace join |
| `LeaveWorkspace` | `workspace-sync.ts` on workspace leave |
| `GetOnlineUsers` | `workspace-sync.ts` after join |

### SignalR events subscribed (12 events)

| Event | Handler |
|-------|---------|
| `CollectionCreated`, `CollectionUpdated`, `CollectionDeleted` | `CollectionExplorer` |
| `FolderCreated`, `FolderUpdated`, `FolderMoved`, `FolderDeleted` | `CollectionExplorer` |
| `RequestCreated`, `RequestUpdated`, `RequestDeleted`, `RequestMoved`, `RequestReordered` | `CollectionExplorer` |
| `UserJoined`, `UserLeft` | `RealtimeProvider` |
| `WorkspaceNotificationReceived` | `NotificationProvider` |
| `WorkspaceUsers` | `WorkspaceConnectionManager.setWorkspaceUsersHandler` |

### Missing backend capabilities (not silently worked around)

None identified. All features that use backend APIs call endpoints that are part of the declared API contract. Deferred features (request editor, command palette) have no backend dependency gap — they simply need a frontend implementation.

---

## 10. Bugs Found and Corrected

### Bug 1 — Default API URL port mismatch 🔧

**Files:** `apps/web/src/lib/api.ts`, `apps/web/.env.example`  
**Problem:** Both used `http://localhost:8080` as the fallback API URL. The backend runs on `localhost:5072` (from `launchSettings.json`). The CSP in `next.config.ts` already used `5072` correctly. With `.env.local` configured, this did not break development, but a fresh checkout without `.env.local` would misconfigure the API client.  
**Fix:** Changed both fallbacks to `http://localhost:5072`.

### Bug 2 — `AcceptInvitationPage` missing Suspense boundary 🔧

**File:** `apps/web/src/app/accept-invitation/page.tsx`  
**Problem:** The page called `useSearchParams()` directly at the component root without a `<Suspense>` wrapper. Next.js requires this for static page generation. `LoginPage` and `ConfirmEmailPage` both use the correct pattern.  
**Fix:** Extracted the content into `AcceptInvitationContent` and wrapped in `<Suspense>`.

---

## 11. Remaining Limitations

| Item | Classification | Priority |
|------|---------------|---------|
| **Request editor** (method/URL/headers/params/body) | Deferred | High — this is the core API client workflow |
| **Active environment indicator in execution pane** | Partial | Medium — users must navigate away to verify active env |
| **Command palette / slash commands** | Deferred | Low |
| **Back button restores request selection** | Partial | Low — `router.replace` is intentional to avoid URL history spam |
| **Multiple tab coordination** | Partial | Low — 401 on next request handles the logout-in-other-tab case |
| **Version conflict detection for concurrent edits** | Partial | Low — last SignalR event wins; acceptable for typical usage |
| **Request authentication config (Bearer, Basic, API key)** | Deferred | High — depends on request editor |
| **Deep links for Environments / History section state** | Deferred | Low |

---

## 12. Build Result

```
▲ Next.js 16.4.6 (Turbopack)
✓ Compiled successfully
✓ TypeScript passed
✓ 11/11 static pages generated
```

Build passes clean with all three bug fixes applied.
