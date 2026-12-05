# APIHub — Project Context

> Read this at the start of every new session before writing any code.
> Last updated: 2026-12-05 (Step 360)

---

## What this project is

APIHub is a **real-time API collaboration platform** (Postman-like). Teams share workspaces, build API collections, run HTTP requests live, manage environments with variable substitution, and see each other's presence in real time. There are two clients — a **web app** and a **desktop app** (Tauri) — sharing a single backend and shared TypeScript packages.

---

## Monorepo structure

```
API-Collaboration-Platform/
├── apps/
│   ├── web/                  # Next.js 16 — primary active client (browser)
│   └── desktop/              # Tauri 2 + React (Vite) — desktop client
├── packages/
│   ├── api-client/           # @apihub/api-client  — typed HTTP service classes
│   ├── types/                # @apihub/types        — shared TypeScript interfaces
│   ├── ui/                   # @apihub/ui           — shared React components
│   └── utils/                # @apihub/utils        — date, url, http-status helpers
├── backend/
│   └── src/ApiHub.Api/       # ASP.NET Core .NET 10 Web API
├── docs/                     # Per-feature markdown docs
├── docker-compose.yml        # MySQL 8.4 + Redis 7.4 + API + (optional pgAdmin)
├── .env                      # gitignored — real local secrets
└── .env.example              # committed — placeholder values only, NEVER real creds
```

---

## Tech stack

| Layer | Technology | Notes |
|---|---|---|
| Web app | Next.js 16.4.6, TypeScript, App Router | `apps/web` |
| Desktop app | Tauri 2 + React 18 + Vite | `apps/desktop` |
| Backend API | ASP.NET Core .NET 10, Minimal API | `backend/src/ApiHub.Api` |
| ORM | EF Core **9.x** + Pomelo 9.0.0 | **Do NOT upgrade to EF Core 10 — Pomelo not compatible yet** |
| Auth | ASP.NET Core Identity + JWT Bearer 9.0.0 | Tokens: 15 min access, 7 day refresh |
| Database | MySQL 8.4 | Docker only in dev |
| Cache / Presence | Redis 7.4, StackExchange.Redis 2.8.24 | |
| Real-time | SignalR (built-in .NET — no extra package) | Hub: `/hubs/workspaces` |
| Email | MailKit 4.7.1.1 | Gmail SMTP, workspace invitations only |
| Desktop cache | SQLite via `@tauri-apps/plugin-sql` | 6-table schema in app data dir |
| Desktop auth storage | OS keychain via `keyring` crate | Rust command: `secure_storage` |

---

## Running the project

```bash
# Start all infrastructure + backend in Docker
docker compose up -d
# API → http://localhost:5001  (mapped from container :8080)

# Web dev server
npm run dev --workspace=@apihub/web         # http://localhost:3000

# Desktop dev server
npm run dev --workspace=@apihub/desktop     # Tauri window opens

# Backend (alternative to Docker, for local dotnet run)
cd backend/src/ApiHub.Api && dotnet run     # listens on http://localhost:5072
```

**Port map:**
- Web: `3000`
- Backend (Docker): `5001` → `NEXT_PUBLIC_API_URL` / `VITE_API_URL` defaults: web uses `localhost:5072` (direct), desktop uses `localhost:5072`
- MySQL: `3306`
- Redis: `6379`

**Environment variable files (never commit credentials):**
- `.env` — Docker Compose secrets (MySQL password, JWT key, email credentials)
- `backend/src/ApiHub.Api/appsettings.Local.json` — gitignored, overrides for local backend
- `apps/web/.env` or `.env.local` — `NEXT_PUBLIC_API_URL=http://localhost:5072`
- `apps/desktop/.env` — `VITE_API_URL=http://localhost:5072`

---

## Shared packages

### `@apihub/types` — TypeScript interfaces

| Type | Key fields |
|---|---|
| `Workspace` | id, name, slug, ownerId, createdAt, updatedAt |
| `WorkspaceMember` | id, workspaceId, userId, email, displayName, role, joinedAt |
| `WorkspaceRole` | `"Owner" \| "Admin" \| "Member"` |
| `Collection` | id, workspaceId, name, description, createdByUserId, createdAt, updatedAt |
| `CollectionFolder` | id, collectionId, parentFolderId, name, description, createdByUserId?, children?, createdAt, updatedAt |
| `ApiRequestListItem` | id, collectionId, folderId, name, method, url, updatedAt |
| `ApiRequest` | full request object — headers, queryParams, body, bodyType, formData, auth, version, etc. |
| `HttpMethod` | `"GET" \| "POST" \| "PUT" \| "PATCH" \| "DELETE" \| "HEAD" \| "OPTIONS"` |
| `Environment` | id, workspaceId, name, description, createdAt, updatedAt |
| `EnvironmentVariable` | id, environmentId, name, value, isSecret, hasValue |

### `@apihub/api-client` — Service classes

Instantiated via `createApiClient({ baseUrl, onTokensUpdated, onUnauthorized })`. Returns:

| Property | Service | Key methods |
|---|---|---|
| `authService` | `AuthService` | login, logout, register, refresh, confirmEmail, forgotPassword, resetPassword, me |
| `authSession` | `AuthSession` | login, logout, getCurrentUser, clearSession |
| `tokenManager` | `TokenManager` | setTokens, getTokens, clear |
| `workspaceService` | `WorkspaceService` | list, create, get, update, delete, transferOwnership |
| `workspaceMemberService` | `WorkspaceMemberService` | list, updateRole, remove, leave |
| `workspaceInvitationService` | `WorkspaceInvitationService` | list, invite, accept, revoke |
| `collectionService` | `CollectionService` | list, getById, create, update, delete, getFolders, createFolder, updateFolder, deleteFolder |
| `requestService` | `RequestService` | listRoot, listByFolder, getById, create, update, delete |
| `requestExecutionService` | `RequestExecutionService` | execute |
| `requestHistoryService` | `RequestHistoryService` | list, getById, delete, export |
| `collectionAnalyticsService` | `CollectionAnalyticsService` | getCollectionStats, getWorkspaceStats |
| `environmentService` | `EnvironmentService` | list, get, create, update, delete, duplicate, setActive, getActive, import, export, preview resolution |
| `environmentVariableService` | `EnvironmentVariableService` | list, create, update, delete, bulkUpdate, bulkDelete |

### `@apihub/ui` — Shared React components

| Export | Purpose |
|---|---|
| `AppLayout` | Main two-pane layout (sidebar + content) |
| `WorkspaceSidebar` | Left nav (sections: overview, collections, environments, history, members, invitations, settings) |
| `WorkspaceSwitcher` | Workspace dropdown at top of sidebar |
| `AuthForm`, `RegisterForm`, `ConfirmEmailForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `AuthNavigation` | Auth page forms |
| `AuthLoading` | Full-screen loading spinner for auth init |
| `ConfirmDialog` | Modal confirmation dialog with `destructive` prop |
| `ThemeProvider`, `useTheme` | Light/dark/system theme management |
| `Button` | Styled button with variants |

### `@apihub/utils`

`date.ts`, `url.ts`, `http-status.ts`, `duration.ts`, `debounce.ts`

---

## Web app (`apps/web`)

### Routes

| Route | File | Purpose |
|---|---|---|
| `/` | `app/page.tsx` | Landing / redirect to workspaces |
| `/login` | `app/login/page.tsx` | Login form (uses `@apihub/ui` `AuthForm`) |
| `/register` | `app/register/page.tsx` | Registration |
| `/confirm-email` | `app/confirm-email/page.tsx` | Email confirmation with token from URL |
| `/forgot-password` | `app/forgot-password/page.tsx` | Forgot password |
| `/reset-password` | `app/reset-password/page.tsx` | Reset password with token |
| `/accept-invitation` | `app/accept-invitation/page.tsx` | Accept workspace invite (redirects to login if not authed, stores token in sessionStorage) |
| `/workspaces` | `app/workspaces/page.tsx` | Main app shell — all workspace features |

### Web app providers

| Provider | File | Provides |
|---|---|---|
| `AuthProvider` | `providers/AuthProvider.tsx` | `useAuth()` → `{ user, loading, login, logout }` — restores session from `localStorage` refresh token on page load |
| `WorkspaceProvider` | `providers/WorkspaceProvider.tsx` | `useWorkspace()` → workspaces list, selectedWorkspace, members, roles, reload helpers — persists selected workspace ID in `localStorage` |
| `RealtimeProvider` | `providers/RealtimeProvider.tsx` | `useRealtime()` → `{ connectionStatus, onlineUsers, connection }` |
| `NotificationProvider` | `providers/NotificationProvider.tsx` | `useNotifications()` → notifications list, unreadCount, loading, error, markAsRead, markAllAsRead, browser permission helpers, reload |
| `WebSettingsProvider` | `providers/WebSettingsProvider.tsx` | `useWebSettings()` → `{ settings, updateSettings, resetSettings }` — persists to `localStorage` at `apihub:settings`; syncs `appearance.theme` to `ThemeProvider` |
| `ThemeProvider` | (from `@apihub/ui`) | `useTheme()` → theme toggle |

### Web API client (`src/lib/api.ts`)

Single exported singleton. All service instances exported from here:
```ts
workspaceService, workspaceMemberService, workspaceInvitationService,
workspaceNotificationService,
collectionService, requestService, requestExecutionService,
requestHistoryService, collectionAnalyticsService,
environmentService, environmentVariableService
```
Refresh token stored in an HttpOnly cookie (`apihub_rt`, `SameSite=Strict`, `Path=/api/v1/auth`) set by the server. No token is written to `localStorage`.
Unauthorized handler redirects to `/login?session=expired`.

### Web SignalR (`src/lib/signalr/`)

| File | Purpose |
|---|---|
| `workspace-connection.ts` | Creates `HubConnection` to `/hubs/workspaces` with live `accessTokenFactory` and exponential backoff reconnect |
| `workspace-manager.ts` | `WorkspaceConnectionManager` — connect, join, leave, disconnect, restoreWorkspaces on reconnect |
| `workspace-sync.ts` | Low-level `joinWorkspace` / `leaveWorkspace` hub invocations |
| `realtime-event-types.ts` | TypeScript DTOs matching all backend `Modules/Realtime/DTOs/*.cs` events |

### Web Realtime context (`src/providers/RealtimeProvider.tsx`)

`RealtimeProvider` sits inside `WorkspaceProvider` in the workspace page. Provides `useRealtime()` → `{ connectionStatus, onlineUsers, connection }`.
- Connects on login, disconnects on logout
- Joins/leaves workspace group when `selectedWorkspaceId` changes
- Reconnects with fresh access token on network recovery
- Presence: seeds from `GetOnlineUsers`, updates on `UserJoined` / `UserLeft`

Connection status values: `"disconnected" | "connecting" | "connected" | "reconnecting"`

### Web Sync UI (`src/components/sync/`)

| Component | Purpose |
|---|---|
| `ConnectionStatusBar` | Banner shown when not connected (connecting/reconnecting/disconnected) |
| `ConnectionStatusDot` | Inline dot used in `WebHeader` |

### Workspace permissions helper (`src/lib/workspace-permissions.ts`)

Client-side UX helpers (backend enforces the real rules):
- `canManageMembers(role)` → Owner or Admin
- `canChangeRole(role)` → Owner only
- `canRemoveMember(currentRole, targetRole, isCurrentUser)` → Owner removes non-owners; Admin removes Members
- `canLeaveWorkspace(role)` → non-Owner
- `canDeleteWorkspace(role)` → Owner only

### Web app features (`src/features/`)

**`workspace/`**
- `WorkspaceOverview.tsx` — workspace summary card
- `WorkspaceSettings.tsx` — rename, transfer ownership, delete workspace
- `WorkspaceMembers.tsx` — member list, role changes, remove, invite link
- `WorkspaceInvitations.tsx` — pending invitations list, revoke

**`collections/`**
- `CollectionExplorer.tsx` — full collection/folder/request tree with CRUD, lazy loading, URL navigation, search/filter
- `CollectionAnalyticsDashboard.tsx` — collection execution analytics

**`history/`**
- `HistorySection.tsx` — select collection + request → view history
- `RequestHistoryPanel.tsx` — history list for a request
- `HistoryTimeline.tsx` — timeline visualization
- `HistoryComparisonView.tsx` — diff two history entries
- `HistoryDurationChart.tsx` — response time chart
- `SlowRequestPanel.tsx` — slow request detection panel

**`requests/`**
- `RequestExecutionPane.tsx` — Send button, loading state, response viewer (Body/Headers/Details tabs), copy body, truncation handling; `key={requestId}` in CollectionExplorer resets state on request switch
**`environments/`**
- `EnvironmentManager.tsx` — two-pane layout: environment list sidebar (create, rename, duplicate, delete, set-active) + variable editor (key/value table, secret toggle, eye reveal, bulk save). `key={workspaceId}` for workspace switch protection.

### Collection explorer details (Step 325 — complete)

- **URL navigation**: selecting a request writes `?cid=<collectionId>&request=<requestId>`
- **Refresh restore**: on mount, reads URL params → `requestService.getById` → restores selection; 404 silently clears params
- **Cross-workspace**: `key={workspaceId}` on the component forces remount; stale params from old workspace get 404 and are cleared
- **Search/filter**: client-side — filters collections by name and loaded requests by name/method/URL
- **Lazy load**: collection content (tree + root requests) on first expand; folder requests on first folder expand
- **Supported**: CRUD for collections, nested folders (unlimited depth), requests

### Key history / comparison utilities

- `src/lib/history-comparison.ts` — diff logic for comparing two history entries
- `src/lib/history-export.ts` — export history as CSV
- `src/lib/slow-request.ts` — slow request detection logic
- `src/lib/slow-request-settings.ts` — settings for slow request threshold

---

## Desktop app (`apps/desktop`)

Built with Tauri 2 + React 18 + Vite. More complete than the web app — has full request execution, environments, real-time sync, offline mode.

### Context tree in `App.tsx` (outermost → innermost)

```
NetworkProvider
  NotificationProvider (SignalR notification hub)
    PresenceProvider (SignalR presence)
      WorkspaceProvider
        WorkspaceSyncProvider
          SyncManagerProvider
            CommandProvider
              KeyboardShortcutsProvider
                SettingsProvider
                  NavigationProvider
```

### Desktop features

**Auth**
- `features/auth/LoginPage.tsx` — login form
- `features/auth/DesktopAuthScreen.tsx` — auth wrapper
- `lib/desktop-auth.ts` — Tauri-specific auth helpers
- `lib/secure-storage.ts` — OS keychain via Rust `keyring` for refresh token storage

**Workspaces**
- `features/workspace/WorkspacePage.tsx` — main workspace shell
- `features/workspaces/WorkspaceOverview.tsx`, `WorkspaceMembers.tsx`, `WorkspaceMemberManagement.tsx`, `WorkspaceSettings.tsx`, `WorkspaceInvitations.tsx`, `AcceptInvitation.tsx`, `CreateWorkspaceForm.tsx`, `InviteMemberForm.tsx`

**Collections**
- `components/collections/CollectionExplorer.tsx` — full collection tree with real-time sync, offline mode
- `components/collections/FolderTree.tsx`, `RequestList.tsx`, `CreateItemForm.tsx`
- `components/collections/CollectionIO.tsx` — import/export UI
- `components/collections/CollectionAnalyticsDashboard.tsx`, `ExecutionTimeSeriesChart.tsx`, `PerformanceRegressionSection.tsx`
- `lib/collection-io.ts` — Postman collection import/export logic
- `lib/postman.ts` — Postman format serialization

**Requests**
- `components/requests/RequestEditor.tsx` — full request editor (tabs: params, headers, body, auth); conflict detection, concurrent edit banner
- `components/requests/BodyEditor.tsx` — body input (JSON, form-data, raw, binary, x-www-form-urlencoded)
- `components/requests/KeyValueEditor.tsx` — reusable key-value table (headers, params, form fields)
- `components/requests/HighlightedUrlInput.tsx` — URL bar with environment variable highlighting
- `components/requests/ResponseViewer.tsx` — response display (status, headers, body, timing)
- `components/requests/RequestHistoryPanel.tsx`, `HistoryTimeline.tsx`, `HistoryComparisonView.tsx`, `HistoryDurationChart.tsx`, `SlowRequestPanel.tsx`

**Environments**
- `components/environments/EnvironmentManager.tsx` — full environment + variable CRUD, active env selection, Postman import, variable resolution preview

**Real-time sync (Steps 304–309)**

| File | Purpose |
|---|---|
| `collaboration/workspace-sync.service.ts` | `WorkspaceSyncService` — singleton SignalR hub manager; `setWorkspace`, `onStatus`, `onEvent`, `onReconnected`, `trackSave` (10s echo suppression) |
| `collaboration/sync.types.ts` | `SyncEvent` discriminated union (12 event types), `SyncStatus` |
| `collaboration/sync-event-handler.ts` | `routeSyncEvent()` dispatcher |
| `collaboration/presence.service.ts` | Presence state management |
| `collaboration/presence-connection.ts` | Presence SignalR connection |
| `contexts/WorkspaceSyncContext.tsx` | `useWorkspaceSync()` |
| `contexts/PresenceContext.tsx` | `usePresence()` |
| `services/sync/sync-manager.service.ts` | Queues and serializes outbound sync operations, out-of-order guard, `runInTransaction` for SQLite |
| `services/sync/conflict-resolution.service.ts` | Detects, stores, resolves conflicts per userId |
| `components/sync/ConflictResolutionDialog.tsx` | UI for showing local vs server diff and resolving |
| `components/sync/SyncStatusBar.tsx` | Sync status display in header |

**Network & Offline (Steps 305–306)**

| File | Purpose |
|---|---|
| `network/network-monitor.ts` | Wraps `window online/offline` events |
| `network/network.service.ts` | Pings `/health/live` every 30s to detect server unavailability |
| `contexts/NetworkContext.tsx` | `useNetwork()` → `networkStatus`, `connectivityMode` (`"online" \| "offline-readonly"`) |
| `components/network/NetworkStatusIndicator.tsx` | Banner shown when server unreachable |
| `components/network/OfflineBanner.tsx` | "Showing cached data" banner in offline mode |

**SQLite Offline Cache (Step 306)**

| File | Purpose |
|---|---|
| `cache/cache.service.ts` | Raw SQLite CRUD via `@tauri-apps/plugin-sql`; `closeDatabase()` for safe restore |
| `cache/cache-manager.ts` | High-level: `saveWorkspaces`, `saveCollections`, `saveFolders`, `saveRequests`, `getFullRequest`, `clearUserCache` |
| `cache/cache.types.ts` | Cache entity types |

6-table schema: `cached_workspaces`, `cached_collections`, `cached_folders`, `cached_requests_list`, `cached_requests_full`, `cache_meta`.
DB file: `{appDataDir}/apihub_cache.db`. Sensitive data (tokens, secret variable values) never cached.

**Data Integrity & Backup (Step 309 follow-up)**

| File | Purpose |
|---|---|
| `services/storage/data-integrity.service.ts` | `PRAGMA integrity_check`, stats, verify, repair, record check results |
| `services/storage/cache-backup.service.ts` | `VACUUM INTO` hot backups, list, verify, restore (preserves pre-restore as `.pre_restore`) |
| `services/storage/migration-manager.service.ts` | SQLite schema migration management |
| `components/settings/DataRecoverySettings.tsx` | UI: health badge, backup list, run-check/create/verify/restore/delete |

**Settings**

Sections: General, Appearance (light/dark/system + accent color), Editor (font size, tab size, word wrap, minimap), Requests (follow redirects, timeout, response preview limit), Updates (stable/beta/dev channel, auto-check), Keyboard Shortcuts, Performance Diagnostics, Data Recovery, About.

**Other desktop features**
- `components/commands/CommandPalette.tsx` — global command palette
- `components/search/GlobalSearch.tsx` — global search across workspace
- `components/collaboration/WorkspacePresence.tsx`, `PresenceAvatar.tsx`, `TypingIndicator.tsx` — presence UI
- `lib/deep-link.ts` — Tauri deep link handling (for invitation links etc.)
- `lib/keyboard-shortcuts.ts` — keyboard shortcut definitions
- `services/app/update.service.ts` — app auto-update via `tauri-plugin-updater`
- `services/app/app-info.service.ts` — version info
- `services/diagnostics/performance-monitor.service.ts` — FPS/memory diagnostics

### Tauri Rust commands (`src-tauri/src/lib.rs`)

| Command | Purpose |
|---|---|
| `secure_storage::save_refresh_token` | Save to OS keychain |
| `secure_storage::get_refresh_token` | Read from OS keychain |
| `get_app_data_dir` | Returns app data directory path |
| `ensure_dir` | Creates directory if missing |
| `get_file_info` | File metadata (size, modified) |
| `list_backup_files` | List backup files by extension in a dir |
| `copy_file_safe` | Safe file copy (validates within app dir) |
| `delete_file` | Delete a file (validates within app dir) |
| `save_file` | Write string content to a file |

Plugins: `tauri-plugin-sql`, `tauri-plugin-autostart`, `tauri-plugin-deep-link`, `tauri-plugin-updater`, `tauri-plugin-opener`

---

## Backend (`backend/src/ApiHub.Api`)

### Module structure

```
Modules/
├── Identity/      — auth endpoints + user management
├── Workspaces/    — workspaces, members, invitations, notifications
├── Collections/   — collections, folders, requests, execution, analytics, tags, files
├── Environments/  — environments, variables, resolution, change history
└── Realtime/      — SignalR hub, presence, event publisher
```

### Identity module

**Endpoints** (`/api/v1/auth/*`):
- `POST /auth/login` — returns access token + refresh token
- `POST /auth/register` — creates user; **in Development: auto-confirms email immediately**
- `POST /auth/refresh` — exchange refresh token for new access token
- `POST /auth/logout` — revoke refresh token
- `GET /auth/me` — current user info
- `POST /auth/confirm-email` — confirm email with token
- `POST /auth/forgot-password` — send reset email
- `POST /auth/reset-password` — reset with token

**Key services:**
- `TokenService` — generates JWT (15 min), reads from `JwtSettings`
- `RefreshTokenService` — generates 7-day refresh tokens, tracks family (rotation-based revocation)
- `CurrentUserService` — extracts user from JWT claims

**JWT config:** reads from `access_token` query string too (for SignalR connections). `RequireConfirmedEmail = true`.

### Workspaces module

**Endpoints** (`/api/v1/workspaces/*`):
- CRUD for workspaces (Owner only: update, delete, transfer ownership)
- Member management: list, update role (Owner: any role; Admin: Members only), remove, leave
- Invitations: list, invite (sends email), accept, revoke
- Notifications: list, mark-read, mark-all-read, delete

**Key services:**
- `WorkspaceService` — workspace CRUD, ownership transfer
- `WorkspaceAuthorizationService` — role-based access checks
- `WorkspaceInvitationService` — invite token generation + accept logic (checks `EmailConfirmed`, email match)
- `WorkspaceInvitationTokenService` — SHA-256 token hashing
- `WorkspaceNotificationService` — in-app notifications
- `WorkspaceActivityService` — activity log

**Roles:** Owner > Admin > Member. Owners can do everything. Admins can manage Members. Members can only read.

### Collections module

**Endpoints:**
- Collections CRUD: `GET/POST /workspaces/{id}/collections`, `GET/PUT/DELETE /collections/{id}`
- Folders: `GET .../folders/tree`, `POST/PUT/DELETE .../folders/{id}`
- Requests: `GET .../requests` (paginated), `GET .../requests/root`, `GET .../requests/folder/{fid}`, `GET/POST/PUT/DELETE .../requests/{id}`, `PATCH .../requests/{id}/move`, `PATCH .../requests/{id}/reorder`, `POST .../requests/{id}/duplicate`
- Request search: `GET .../requests?search=&method=&page=&pageSize=`
- Execution: `POST .../requests/{id}/execute`
- History: `GET/DELETE .../requests/{id}/history`, `GET .../history/csv`
- Tags: `GET/POST/PUT/DELETE .../tags`, `POST .../requests/{id}/tags`
- File attachments: `POST/DELETE .../requests/{id}/files`
- Binary files: `POST/DELETE .../requests/{id}/binary`
- Examples: `GET/POST/PUT/DELETE .../requests/{id}/examples`
- Analytics: `GET .../collections/{id}/analytics`, `GET .../workspaces/{id}/analytics`

**Key services:**
- `CollectionService`, `CollectionFolderService`, `ApiRequestService`
- `HttpRequestExecutionService` — sends the actual HTTP request on behalf of the user
- `IOutboundRequestPolicy` / `PublicOutboundRequestPolicy` — controls which URLs can be targeted
- `RequestHistoryService`, `RequestHistoryCsvExporter`, `RequestHistoryCleanupService`
- `ApiRequestTagService`, `ApiRequestTagAssignmentService`
- `ApiRequestExampleService` — saved request/response examples
- `ApiRequestFileStorageService` — file attachment storage
- `CollectionExecutionAnalyticsService`, `WorkspaceExecutionAnalyticsService`

### Environments module

Rich environment system with variable resolution, change tracking, diagnostics.

**Endpoints** (`/api/v1/workspaces/{id}/environments/*`):
- CRUD + duplicate
- Variables CRUD + bulk update + bulk delete
- Active environment: `GET/PUT .../active`
- Change history: `GET .../history`
- Variable usage: `GET .../variables/usage`
- Unresolved variables: `GET .../unresolved`
- Resolution preview: `POST .../preview`
- Import/export (Postman format)
- Diagnostics: `GET .../diagnostics`
- Dependency scan: `GET .../dependencies`

**Key services:**
- `EnvironmentService`, `EnvironmentVariableService`, `ActiveEnvironmentService`
- `VariableResolutionService` — resolves `{{variable}}` in URLs, headers, body
- `EnvironmentResolutionContext` / `EnvironmentResolutionContextFactory`
- `EnvironmentSecretService` — handles secret variable masking
- `EnvironmentImportExportService` — Postman environment format
- `EnvironmentChangeLogService`, `EnvironmentChangeHistoryCleanupService`
- `EnvironmentDependencyScanner`, `EnvironmentVariableUsageService`
- `UnresolvedVariableService`

### Realtime module

- `WorkspaceHub.cs` — SignalR hub at `/hubs/workspaces`. Methods: `JoinWorkspace`, `LeaveWorkspace`, `GetOnlineUsers`
- `WorkspaceEventPublisher` — publishes events to group (collection changed, request updated, etc.)
- `WorkspacePresenceService` — tracks who is in which workspace
- `WorkspaceConnectionTracker` — maps connection IDs to users

### Infrastructure & Configuration

| File | Purpose |
|---|---|
| `Configuration/JwtSettings.cs` | JWT key, issuer, audience |
| `Configuration/EmailSettings.cs` | SMTP config; `IsConfigured` guards on SenderAddress + Password |
| `Infrastructure/SmtpEmailService.cs` | MailKit Gmail SMTP; `CheckCertificateRevocation = false` for macOS |
| `Infrastructure/IEmailService.cs` | Interface: `SendWorkspaceInvitationAsync` |
| `Infrastructure/CorrelationIdMiddleware.cs` | Request correlation ID |
| `Program.cs` | Full service registration, middleware pipeline, loads `appsettings.Local.json` |

**Email credential locations:**
- Local dev: `appsettings.Local.json` (gitignored)
- Docker: `.env` → `Email__*` double-underscore env vars in `docker-compose.yml`
- `appsettings.Development.json` is git-tracked — credentials must NOT go there

---

## Important rules

1. **EF Core 9.x — do not upgrade to 10.** Pomelo.EntityFrameworkCore.MySql is not yet compatible.
2. **Never commit credentials.** `.env` and `appsettings.Local.json` are gitignored. `.env.example` must have placeholder values only.
3. **Dev email confirmation.** `IdentityEndpoints.cs` auto-confirms email in `IsDevelopment()`. New dev users can log in immediately after registering.
4. **MailKit + macOS.** `SmtpEmailService.cs` has `client.CheckCertificateRevocation = false` to prevent SSL handshake failures.
5. **SignalR JWT.** Token read from `access_token` query string — required for browser WebSocket connections.
6. **Next.js 16 navigation.** Use `useSearchParams`, `useRouter`, `usePathname` from `next/navigation` (NOT `next/router`).
7. **Invitation acceptance rules.** Invited user must: (a) have an account, (b) `EmailConfirmed = true`, (c) be logged in, (d) logged-in email must match invitation email exactly. 403 if any check fails.
8. **Workspace roles are enforced on backend.** Client-side role helpers in `workspace-permissions.ts` are UX only.
9. **Desktop offline mode.** `connectivityMode === "offline-readonly"` disables all mutations, shows cached data with stale banner. Never auto-overwrite unsaved editor content.
10. **SQLite VACUUM INTO.** Used for desktop backups — consistent hot backup with no downtime or file locking.
11. **JWT access token lifetime is 15 minutes** (configured via `Jwt:ExpiryMinutes` in `appsettings.json`). Refresh tokens remain 7 days. Clock skew is 30 seconds (`ClockSkew = TimeSpan.FromSeconds(30)`). Key must be ≥ 32 bytes.
12. **Redis is wired but unused at application level.** `IConnectionMultiplexer` is registered and health-checked, but no code currently reads/writes Redis. It is infrastructure-ready for a SignalR backplane when horizontal scaling is needed.
13. **WorkspacePresenceService and WorkspaceConnectionTracker are in-memory singletons.** Presence state does not survive an API restart. Single-instance deployment is required until a Redis SignalR backplane is added.
14. **EF Core migrations do not run automatically on startup.** Run `dotnet ef database update` as a separate deployment step before starting a new API container.
15. **File attachments stored on a Docker volume** (`apihub_request_files`). The `apihub_dataprotection` volume (ASP.NET Data Protection key ring) must also be preserved — losing it forces re-authentication for all users.

---

## Release blockers (Phase 9)

Must be resolved before any public launch:

| # | Blocker | Area | Step |
|---|---|---|---|
| 1 | ~~`ASPNETCORE_ENVIRONMENT: Development` in docker-compose.yml~~ — `Production` in base file; `docker-compose.override.yml` for local dev | Infrastructure | ✅ 356 |
| 2 | ~~JWT key placeholder `CHANGE_THIS_...` as appsettings.json default~~ — startup guard + key-length validation added | Backend | ✅ 348 |
| 3 | ~~Refresh token in `localStorage` (web) — needs `HttpOnly` cookie~~ — HttpOnly `SameSite=Strict` cookie implemented | Web / Backend | ✅ 348 |
| 4 | ~~No HTTPS enforcement guard for `NEXT_PUBLIC_API_URL`~~ — `next.config.ts` throws at build if `http://` non-localhost URL is set | Web | ✅ 356 |
| 5 | Production API host, TLS, DNS not provisioned | Infrastructure | ⏳ 361 |
| 6 | ~~Desktop updater endpoint is `releases.apihub.example.com` (placeholder)~~ — `releases.apihub.chabhouy.com` committed | Desktop | ✅ 360 |
| 7 | macOS code signing and notarization not completed | Desktop | ⏳ 361 |

---

## Step completion status (as of 2026-12-05)

### Web app
| Step | Description | Status |
|---|---|---|
| 324 | Team collaboration — member management, invitation UI | ✅ Complete |
| 325 | Collection management — explorer, CRUD, URL nav, search, refresh restore | ✅ Complete |
| 326 | Request editor — full editing (params, headers, body, auth) | ⏳ Pending |
| 327 | Request execution and response viewer — Send button, Body/Headers/Details tabs | ✅ Complete |
| 328 | Environment management — CRUD, variables, secret masking, active env selection | ✅ Complete |
| 329 | Request history — list, filter, detail, comparison, delete, export, Postman IO | ✅ Complete |
| 330 | Collection analytics dashboard — all 8 endpoints, time series, regressions, export | ✅ Complete |
| 331 | Real-time collaboration — SignalR, presence, 12-event collection sync, connection UX | ✅ Complete |
| 332 | Notifications — notification center, bell badge, real-time SignalR delivery, browser notifications, preferences | ✅ Complete |
| 333 | Web application settings — Appearance, Editor, Requests, General, Notifications, Account; modal via header gear icon; localStorage persistence | ✅ Complete |
| 334 | Global search — Cmd+K dialog, workspace/collection/request results, debounce, AbortController, keyboard navigation | ✅ Complete |
| 336 | Error handling, loading states, empty states — `extractErrorMessage`, shared `ErrorState`/`LoadingState`/`EmptyState`/`InlineError`/`Skeleton` components, `global-error.tsx`, applied to WorkspaceMembers and HistorySection | ✅ Complete |
| 337 | Responsive design — mobile sidebar drawer, CollectionExplorer tree/pane toggle, WebHeader, RequestExecutionPane, analytics, history, dialogs, settings modal bottom-sheet | ✅ Complete |
| 338 | Security review — CSP headers, XSS mitigations, security headers in next.config.ts | ✅ Complete |
| 339 | Performance optimization — dynamic imports, lazy loading, 1 MiB response cap | ✅ Complete |
| 340 | Accessibility review — ARIA labels, keyboard nav, focus management, reduced-motion | ✅ Complete |
| 341 | Integration review — full end-to-end flow audit, shared package usage, edge cases | ✅ Complete |
| 342 | Web Application Finalization — final feature audit, documentation complete (23 docs), build verified, known limitations documented, roadmap updated. **Phase 8 complete.** | ✅ Complete |

### Phase 9 — Pre-Deployment Readiness
| Step | Description | Status |
|---|---|---|
| 343 | Project-Wide Audit — full monorepo survey; 7 release blockers identified; audit report at `docs/pre-deployment/project-wide-audit.md` | ✅ Complete |
| 344 | Architecture Final Review — current + target production architecture documented; module review; auth boundaries; SignalR/Redis strategy; DB migration strategy; scalability limits; architectural decisions; `docs/pre-deployment/architecture-final-review.md` | ✅ Complete |
| 345 | Backend Production Readiness — startup config guard, ForwardedHeaders middleware (RFC 1918 trusted), health check exception redaction, Serilog health-check log filter, explicit 30 s shutdown timeout; build passes; `docs/pre-deployment/backend-production-readiness.md` | ✅ Complete |
| 346 | Database Production Readiness — MySQL 8.4 + utf8mb4 verified; EF Core `EnableRetryOnFailure` + `CommandTimeout(30)` added; fresh-DB migration bug fixed (`IF NOT EXISTS`); `AppDbContextFactory` hardcoded root creds replaced with env var; schema/index/cascade/security review; migration procedure documented; `docs/pre-deployment/database-production-readiness.md` | ✅ Complete |
| 347 | Redis Production Readiness — Redis 7.4 + AOF verified; `requirepass` + `maxmemory 128mb` + `allkeys-lru` added to Docker; host port bound to `127.0.0.1`; `AbortOnConnectFail=false` + timeouts + event logging added to `ConnectionMultiplexer`; full usage audit (infrastructure-ready, zero app data); SignalR/presence in-memory architecture documented; `docs/pre-deployment/redis-production-readiness.md` | ✅ Complete |
| 348 | Authentication Security Hardening — JWT: 15 min lifetime, 30 s ClockSkew, 32-byte key guard; HttpOnly `SameSite=Strict` cookie replaces `localStorage` for web refresh tokens; cookie-first fallback preserves desktop keychain flow; `docs/pre-deployment/authentication-security.md` | ✅ Complete |
| 349 | API Security Hardening — rate limiting (10 named policies; auth per-IP, API per-user), CORS restricted to explicit methods/headers, Kestrel 25 MiB body limit, analytics group auth defense-in-depth, MailKit upgraded to 5.0.0 (CVE fixed), 2 transitive vulns documented as low-risk; `docs/pre-deployment/api-security-hardening.md` | ✅ Complete |
| 350 | Data Protection & Sensitive Data Security — sensitive data inventory, encryption-at-rest review (Data Protection AES-256-CBC, secret masking in API responses), logging redaction verified, transport encryption documented, orphaned-file deletion fixed (request/folder/collection delete now removes physical files), secret rotation procedures; `docs/pre-deployment/data-protection-security.md` | ✅ Complete |
| 351 | Backup & Recovery Strategy — backup scope for all 4 Docker volumes, retention policy (7 daily / 4 weekly), off-host encrypted storage, pre-upgrade snapshot procedure, recovery runbook with RTO breakdown, Redis backup decision (deferred); `docs/pre-deployment/backup-and-recovery.md` | ✅ Complete |
| 354 | Background Jobs & Email — 3 BackgroundService jobs (request history, env history, refresh token cleanup); email confirmation and password-reset emails implemented for production (were TODO/missing); SMTP retry (1 retry, 2 s delay) added; EnvironmentChangeHistoryBackgroundService added (was never scheduled); RefreshTokenCleanupService added; `docs/pre-deployment/background-jobs-and-email.md` | ✅ Complete |
| 355 | File & Storage Management — volume persistence verified; `FileStorage__RootPath` env var confirmed; path traversal protection reviewed (Guid storage keys + GetFullPath prefix check); upload auth (Owner/Admin only); lifecycle cleanup on request/folder/collection delete verified; Dockerfile non-root user documented (not applied — volume migration required); orphan scan gap noted; `docs/pre-deployment/file-and-storage-management.md` | ✅ Complete |
| 356 | Production Configuration — `ASPNETCORE_ENVIRONMENT: Production` in docker-compose.yml (blocker #1 ✅); `docker-compose.override.yml` for local dev; HTTPS build guard in next.config.ts (blocker #4 ✅); desktop `.env.example` created; CORS origins now fully explicit (Tauri indices added); `http://localhost:5001` removed from appsettings.json AllowedOrigins; `.env.example` updated with production placeholders; `docs/pre-deployment/production-configuration.md` | ✅ Complete |
| 357 | Docker Production Review — MySQL host port removed from production compose (dev override restored); API port bound to `127.0.0.1`; health check `start_period` added to all services; API health check added; memory resource limits (mysql 512 MiB, redis 192 MiB, api 512 MiB); backend Dockerfile: non-root user `apihub`, volume dirs pre-created with correct ownership; `.dockerignore` expanded; `docs/pre-deployment/docker-production-review.md` | ✅ Complete |
| 358 | Desktop Release Readiness — `.env.example` expanded (signing key vars); `.github/workflows/desktop-build.yml` created (macOS ARM64+x86_64, Windows, Linux matrix); `*.key` added to root `.gitignore`; known limitations #5 (CSP) and #12 (.env.example) closed; macOS ARM64 debug build verified (.app 52 MiB, .dmg 13 MiB); signing/notarization requirements documented; release blocker #6 (updater endpoint placeholder) remains; `docs/pre-deployment/desktop-release-readiness.md` | ✅ Complete |
| 359 | Web Release Readiness — production build passes (Turbopack, 11 routes); TypeScript clean; ESLint fixed (immutability bug in NotificationProvider, set-state-in-effect downgraded to warn); OG metadata added; .env.example updated with HTTPS docs; auth cookie config verified (HttpOnly, Secure=isProduction, SameSite=Strict); security headers confirmed (CSP, X-Frame, nosniff, Referrer-Policy, Permissions-Policy); `docs/pre-deployment/web-release-readiness.md` | ✅ Complete |
| 360 | Domain & Infrastructure Planning — domain `chabhouy.com`; 3 subdomains finalized (apihub / api.apihub / releases.apihub); release blocker #6 closed (updater endpoint `releases.apihub.chabhouy.com` committed); all `.env.example` and config files updated with real production domains; nginx + certbot + firewall config documented; updater manifest format and directory layout specified; pre-launch checklist created; `docs/pre-deployment/domain-infrastructure-planning.md` | ✅ Complete |

### Desktop app
| Step | Description | Status |
|---|---|---|
| 304 | Real-time collection & request sync (12 event types) | ✅ Complete |
| 305 | Offline detection & network recovery | ✅ Complete |
| 306 | Offline read-only mode + SQLite cache | ✅ Complete |
| 309 | Conflict & cache consistency handling | ✅ Complete |

---

## Docs index

```
docs/
├── architecture/
│   └── project-roadmap.md            ← Phases 1-8 complete; Phase 9 in progress
├── pre-deployment/
│   ├── project-wide-audit.md         ← Step 343 — 7 blockers, full area findings
│   ├── architecture-final-review.md  ← Step 344 — current + target arch, auth, SignalR, DB, scalability
│   ├── backend-production-readiness.md ← Step 345 — exception handling, logging, health checks, proxy, shutdown
│   ├── database-production-readiness.md ← Step 346 — MySQL config, EF Core resiliency, schema review, migrations, security
│   ├── redis-production-readiness.md   ← Step 347 — Redis config, auth, ConnectionMultiplexer, usage audit, presence architecture
│   ├── authentication-security.md     ← Step 348 — JWT signing, cookie architecture, CSRF, desktop keychain, rotation, session revocation
│   ├── api-security-hardening.md      ← Step 349 — rate limiting, CORS, body limits, auth audit, SSRF review, dep vulns
│   ├── data-protection-security.md    ← Step 350 — sensitive data inventory, encryption at rest, logging redaction, transport, file storage, rotation
│   ├── backup-and-recovery.md         ← Step 351 — backup scope, retention, off-host encrypted storage, pre-upgrade snapshots, recovery runbook, Redis decision
│   ├── background-jobs-and-email.md   ← Step 354 — 3 BackgroundService jobs, email confirmation + reset implemented, SMTP retry, known limitations
│   ├── file-and-storage-management.md ← Step 355 — volume persistence, path traversal protection, upload auth, lifecycle cleanup, Dockerfile non-root gap
│   ├── production-configuration.md    ← Step 356 — ASPNETCORE_ENVIRONMENT fix, HTTPS guard, CORS origins, secrets inventory, blocker #1 and #4 resolved
│   ├── docker-production-review.md   ← Step 357 — MySQL port removed, API loopback bind, health checks, resource limits, non-root user
│   ├── desktop-release-readiness.md  ← Step 358 — bundle config, updater, signing requirements, CI workflow, build verified
│   ├── web-release-readiness.md      ← Step 359 — production build, TypeScript, lint, auth cookies, security headers, OG metadata
│   └── domain-infrastructure-planning.md ← Step 360 — 3 subdomains, DNS, nginx, certbot, firewall, updater server, pre-launch checklist
├── database/
├── web/
│   ├── web-application-audit.md      ← Step 320 audit
│   ├── web-architecture-review.md
│   ├── web-authentication.md
│   ├── web-workspace-management.md
│   ├── web-team-collaboration.md
│   ├── web-collection-management.md  ← Step 325 details
│   ├── web-request-editor.md         ← Step 342 — read-only; inline editing deferred
│   ├── web-request-execution.md      ← Step 327 details
│   ├── web-environment-management.md ← Step 328 details
│   ├── web-request-history.md        ← Step 329 details
│   ├── web-collection-analytics.md   ← Step 330 details
│   ├── web-realtime-collaboration.md ← Step 331 details
│   ├── web-notifications.md          ← Step 332 details
│   ├── web-settings.md               ← Step 333 details
│   ├── web-global-search.md          ← Step 334 details
│   ├── web-command-palette.md        ← Step 342 — Cmd+K only; no command palette
│   ├── web-error-handling.md         ← Step 336 details
│   ├── web-responsive-design.md      ← Step 337 details
│   ├── web-security-review.md        ← Step 338 details
│   ├── web-performance-optimization.md ← Step 339 details
│   ├── web-accessibility-review.md   ← Step 340 details
│   ├── web-integration-review.md     ← Step 341 details
│   └── web-known-limitations.md      ← Step 342 — deferred items and release blockers
└── desktop/
    ├── desktop-feature-completion.md
    └── desktop-known-limitations.md
```
