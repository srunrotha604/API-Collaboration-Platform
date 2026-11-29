# Web Application Audit

Step 320 — audit only. No features were added or refactored.
Build status: **TypeScript clean · production build passes** (Next.js 16.4.6, 10 static routes).

---

## 1. Architecture Inventory

### Framework
- **Next.js 16.4.6** — App Router, Turbopack, `cacheComponents`, `partialPrefetching`
- **React 19.3.0** · TypeScript strict · Tailwind CSS 4.3.3

### Routing structure
All routes are statically pre-rendered (`○ Static`):

| Route | File | Purpose |
|---|---|---|
| `/` | `src/app/page.tsx` | Marketing landing page |
| `/login` | `src/app/login/page.tsx` | Login form |
| `/register` | `src/app/register/page.tsx` | Registration form |
| `/confirm-email` | `src/app/confirm-email/page.tsx` | Email confirmation |
| `/forgot-password` | `src/app/forgot-password/page.tsx` | Forgot-password form |
| `/reset-password` | `src/app/reset-password/page.tsx` | Password reset form |
| `/workspaces` | `src/app/workspaces/page.tsx` | **Entire app — single client route** |

The whole authenticated application lives on `/workspaces` with client-side section switching via `useState<WorkspaceSection>`. There are no deep-linkable URLs for collections, requests, environments, or any sub-section.

### App Router layout
```
src/app/layout.tsx         → RootLayout (fonts, inline theme-flash script)
src/app/providers.tsx      → ThemeProvider > AuthProvider
src/app/workspaces/page.tsx → WorkspaceProvider > AppShell
```

### Providers
| Provider | Source | Status |
|---|---|---|
| `ThemeProvider` | `@apihub/ui` | Complete |
| `AuthProvider` | `src/providers/AuthProvider.tsx` | Complete |
| `WorkspaceProvider` | `src/providers/WorkspaceProvider.tsx` | Complete |

No `SyncProvider`, `PresenceProvider`, `NotificationProvider`, `SettingsProvider`, or `NavigationProvider` exist in the web app.

### Shared packages in use
| Package | Used for |
|---|---|
| `@apihub/api-client` | All HTTP + auth session calls |
| `@apihub/types` | Shared domain types |
| `@apihub/ui` | `AppLayout`, `WorkspaceSidebar`, `WorkspaceSwitcher`, auth forms, `ThemeProvider`, `AuthLoading`, `ConfirmDialog`, `Button` |
| `@apihub/utils` | `formatDuration`, `formatDateTime`, `timeAgo`, `getHttpStatusLabel` |

### API client wiring (`src/lib/api.ts`)
Exports: `authSession`, `tokenManager`, `workspaceService`, `workspaceMemberService`, `workspaceInvitationService`, `collectionService`, `requestService`, `requestHistoryService`, `collectionAnalyticsService`.

**Not exported (available in `@apihub/api-client` but not wired):** `environmentService`, `requestExecutionService`.

### Environment
- `NEXT_PUBLIC_API_URL=http://localhost:5072` (`.env.local`)
- No `.env.example` documents required variables.

---

## 2. Feature Inventory and Implementation Status

### Authentication

| Feature | Status | Notes |
|---|---|---|
| Login | **Complete** | `AuthForm` from `@apihub/ui`; navigates to `/workspaces` on success |
| Registration | **Complete** | `RegisterForm`; posts to `api.authService.register`; redirects to `/confirm-email` |
| Email confirmation | **Complete** | `ConfirmEmailForm`; reads `email`+`token` from query string |
| Forgot password | **Complete** | `ForgotPasswordForm`; calls `api.authService.forgotPassword` |
| Reset password | **Complete** | `ResetPasswordForm`; calls `api.authService.resetPassword` |
| Session restore on load | **Complete** | `AuthProvider` calls `authSession.getCurrentUser()` on mount |
| Unauthorized auto-logout | **Complete** | `setUnauthorizedHandler` wired; clears `tokenManager`, sets user null |
| Logout | **Complete** | Calls `authSession.logout()`, navigates to `/login` |
| Redirect already-authenticated users away from `/login` | **Missing** | No guard on login/register pages |
| `register` function on `AuthContext` | **Missing** | Context exposes only `login` and `logout`; register is handled inline in `RegisterPage` without context |

### Workspace Management

| Feature | Status | Notes |
|---|---|---|
| Workspace list and switching | **Complete** | `WorkspaceProvider` + `WorkspaceSwitcher` |
| Create workspace | **Complete** | Inline `CreateWorkspaceModal` in `workspaces/page.tsx` |
| Workspace overview | **Complete** | Stats card, member list, quick-action buttons (buttons are non-functional) |
| Member list display | **Partial** | Members shown in overview. No management (invite/role/remove) UI |
| Member management (invite, role, remove) | **Not implemented** | Section shows "coming soon" |
| Invitations | **Not implemented** | Section shows "coming soon" |
| Workspace settings | **Not implemented** | Section shows "coming soon" |

### Collections and Request Navigation

| Feature | Status | Notes |
|---|---|---|
| Collection list | **Not implemented** | Section shows "coming soon" |
| Folder tree | **Not implemented** | — |
| Request list | **Not implemented** | — |
| Collection creation | **Not implemented** | — |
| Collection import/export | **Not implemented** | — |

### Request Editor and Execution

| Feature | Status | Notes |
|---|---|---|
| Request editor (method, URL, headers, body) | **Not implemented** | `src/features/requests/.gitkeep` only |
| Request execution | **Not implemented** | `requestExecutionService` exists in `@apihub/api-client` but not wired |
| Response viewer | **Not implemented** | — |
| Environment variable substitution | **Not implemented** | — |

### Environment Management

| Feature | Status | Notes |
|---|---|---|
| Environment list and creation | **Not implemented** | `src/features/environments/.gitkeep` only |
| Variable editor | **Not implemented** | `environmentService` available in `@apihub/api-client` but not exported from `src/lib/api.ts` |
| Active environment selection | **Not implemented** | — |

### Request History

| Feature | Status | Notes |
|---|---|---|
| Collection + request picker | **Complete** | `HistorySection` with cascade selects |
| History list with pagination | **Complete** | `RequestHistoryPanel`, page size 10, prev/next |
| Filters (method, status, success/fail, date range) | **Complete** | All filter controls working |
| Execution statistics | **Complete** | Total, success rate, avg duration, fastest/slowest, distribution |
| Latency chart | **Complete** | `HistoryDurationChart` |
| Slow-request panel | **Complete** | `SlowRequestPanel` |
| Execution detail expand | **Complete** | Expand per item: ID, status, duration, response headers |
| Delete single execution | **Complete** | With `window.confirm()` guard |
| Clear all history | **Complete** | With inline confirm UI |
| History comparison (select 2 entries) | **Complete** | `HistoryComparisonView` |
| Export JSON / CSV | **Complete** | `downloadHistoryFile` via `history-export.ts` |
| Request body / response body in detail | **Not implemented** | Comment in code: "not currently exposed by the backend" |
| `window.confirm()` usage | **Issue** | `handleDelete` uses `window.confirm()` — should be replaced with `ConfirmDialog` from `@apihub/ui` for consistency |

### Collection Analytics

| Feature | Status | Notes |
|---|---|---|
| Dashboard component | **Complete** | `CollectionAnalyticsDashboard` — all 6 analytics endpoints called |
| Stat cards, latency percentiles, distribution bars | **Complete** | — |
| Request health table | **Complete** | — |
| Slow requests table | **Complete** | — |
| Failure analysis table | **Complete** | — |
| Most-executed list | **Complete** | — |
| **Reachable from UI** | **Not wired** | `CollectionAnalyticsDashboard` exists but is never rendered; no route or navigation entry points to it |

### Real-time Collaboration

| Feature | Status | Notes |
|---|---|---|
| SignalR connection factory | **Complete** | `workspace-connection.ts`, `WorkspaceConnectionManager` |
| Join/leave workspace, get online users | **Complete** | `workspace-sync.ts` |
| Reconnect and workspace restore | **Complete** | `WorkspaceConnectionManager.onreconnected` handler |
| **Wired to React** | **Not wired** | `WorkspaceConnectionManager` is never instantiated anywhere; no React provider consumes it |
| Presence display (avatars, indicators) | **Not implemented** | — |
| Real-time workspace events | **Not implemented** | No event handlers registered |

### Notifications

| Feature | Status | Notes |
|---|---|---|
| In-app notifications | **Not implemented** | No notification provider or connection |
| Browser notifications | **Not implemented** | — |

### Settings

| Feature | Status | Notes |
|---|---|---|
| Settings section | **Not implemented** | Shows "coming soon" |
| Appearance (theme) | **Partial** | Theme toggle exists in `WebHeader` only; no dedicated settings page |
| Account settings | **Not implemented** | — |

### Search and Command Palette

| Feature | Status | Notes |
|---|---|---|
| Global search | **Not implemented** | `src/hooks/.gitkeep` only |
| Command palette | **Not implemented** | — |

---

## 3. Desktop Consistency Gaps

Features complete in desktop (`apps/desktop`) that have no equivalent in web:

| Desktop feature | Web status |
|---|---|
| `CollectionExplorer` + `FolderTree` + `RequestList` | Not implemented |
| `RequestEditor` (method, URL, headers, body) | Not implemented |
| `ResponseViewer` | Not implemented |
| `EnvironmentManager` | Not implemented |
| `WorkspaceMemberManagement` + `InviteMemberForm` | Not implemented |
| `WorkspaceInvitations` | Not implemented |
| `CollectionIO` (import/export) | Not implemented |
| `CollectionAnalyticsDashboard` | Implemented but not wired |
| Real-time presence (avatars, typing) | Not implemented |
| In-app notifications via SignalR | Not implemented |
| Settings (all 9 sections) | Not implemented |
| Global search / command palette | Not implemented |

### Logic that could use shared packages

| Duplicated/inline logic | Shared alternative |
|---|---|
| `CreateWorkspaceModal` in `workspaces/page.tsx` (inline, unstyled) | Should be a component in `@apihub/ui` or a dedicated `features/workspaces/` file |
| `window.confirm()` in `RequestHistoryPanel` | Use `ConfirmDialog` from `@apihub/ui` |
| Workspace member display in `WorkspaceOverview` (inline JSX) | Should use a shared `MemberList` component |
| `history-comparison.ts`, `history-export.ts` duplicated from desktop | Currently in `src/lib/` for both apps; consider moving to `@apihub/utils` |

### Web-specific concerns

| Concern | Detail |
|---|---|
| No URL-based routing | All sections live on `/workspaces` via `useState`. Deep links, browser back/forward, and bookmarks don't work for sub-sections. |
| No offline capability | No service worker, no cache layer. Web is purely online. |
| Token storage | Tokens stored in memory via `tokenManager` (not localStorage or cookies). Session is lost on tab close/refresh; `authSession.getCurrentUser()` on mount re-validates via the server, so this may be intentional (httpOnly cookie pattern) or may cause friction. Worth verifying with the backend. |

---

## 4. Build Status

| Check | Result |
|---|---|
| TypeScript | **Clean** — no errors |
| Production build | **Passes** — 10 static routes, no warnings |
| Next.js version | 16.4.6 (Turbopack) |
| Bundle split warning | None |

---

## 5. Summary by Priority

### Ready (no work needed)
- Marketing landing page
- Full authentication flow (login, register, confirm, forgot/reset password)
- Session restore and unauthorized handler
- Workspace list, switching, and creation
- Workspace overview
- Request history (complete, well-implemented)
- Collection analytics dashboard component (needs wiring only)
- SignalR infrastructure (needs wiring only)

### Needs implementation (highest impact first)
1. **Collections, folders, request list** — the core navigation tree; blocks everything else
2. **Request editor + execution + response viewer** — primary user workflow
3. **Environment management** — required for meaningful request testing
4. **Member management + invitations** — team collaboration
5. **Wire SignalR** — provider, presence display, event handlers
6. **Wire collection analytics** — component exists, just needs a nav entry and collection context
7. **Settings page** — appearance, account
8. **Notifications** — in-app delivery
9. **Global search + command palette** — discoverability
10. **URL-based routing** — deep links, browser history

### Quick fixes (low effort, consistency)
- Replace `window.confirm()` with `ConfirmDialog` in `RequestHistoryPanel`
- Add redirect away from `/login`/`/register` for authenticated users
- Export `environmentService` from `src/lib/api.ts`
- Add `.env.example`
