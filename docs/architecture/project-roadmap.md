# APIHub — Project Roadmap

---

## Phase 1 — Project Bootstrap
**Status: Complete**

Repository scaffold, monorepo workspace, Tauri 2 desktop shell, shared package structure, TypeScript configuration, Vite build pipeline.

---

## Phase 2 — Core Data Models and Database
**Status: Complete**

SQLite schema design, Rust migration framework (`tauri-plugin-sql`), cache table definitions (workspaces, collections, folders, requests, metadata), WAL mode and busy-timeout configuration.

---

## Phase 3 — Authentication
**Status: Complete**

Login and registration UI, JWT + refresh-token flow, OS keychain integration (`keyring` crate), session restore on startup, token rotation, unauthorized-handler auto-logout, secure-storage Rust commands.

---

## Phase 4 — Workspace and Collection Management
**Status: Complete**

Workspace CRUD, member management, invitation deep links (`apihub://invitations/accept`), collection and folder navigation, request editor, environment management.

---

## Phase 5 — Request Execution and History
**Status: Complete**

Request execution via API client, response viewer, slow-request detection, execution history timeline, latency chart, side-by-side history comparison, history export, collection analytics dashboard.

---

## Phase 6 — Real-time Collaboration and Synchronization
**Status: Complete**

SignalR workspace sync, presence (avatars, typing indicators), real-time notifications, offline cache (workspace/collection/folder), SyncManager with exponential-backoff retry, conflict resolution service and dialog.

---

## Phase 7 — Desktop Application
**Status: Implementation complete (Step 319) · Deferred items documented**

All implementation work for the desktop application is complete. Build verified. Known gaps are
documented and do not block Phase 8.

**Completed in Phase 7:**
- Cache management and data recovery (backup, restore, integrity check)
- Performance diagnostics (startup, screen, sync, cache-query timing)
- Settings system: 9 sections with search index, validation, and reset
- Keyboard shortcuts
- Error handling and crash diagnostics
- Security: least-privilege capabilities, dev tools excluded from release builds, all file commands path-validated
- CSP hardened: `http://localhost:*` and `ws://localhost:*` removed from production, moved to dev-only override
- Release packaging: v1.0.0, macOS bundle verified (`APIHub.app` 7.9 MiB · `APIHub_1.0.0_aarch64.dmg` 4.0 MiB)
- Update delivery: `tauri-plugin-updater`, signing keypair, three release channels, `UpdateSettings` UI
- `AppInfo` service, first-launch migration manager, `AboutSettings` panel

**Deferred from Phase 7 (documented in `docs/desktop/desktop-known-limitations.md`):**
- Live update endpoint hosting (`releases.apihub.example.com`)
- Windows and Linux native CI builds
- macOS code signing and notarization
- Background auto-check scheduler for updates
- Pre-install unsaved-changes warning
- Offline request list / full-request cache (SyncManager extension)
- OS-level (system-tray) notifications
- "Session expired" toast on startup
- `.env.example` with required env-var documentation

---

## Phase 8 — Web Application Completion
**Status: Complete (Step 342) · Deferred items documented**

All agreed implementation work for the web application is complete. Build verified — TypeScript clean,
11 static routes, no compilation errors. Known gaps and deferred features are documented and do not
block moving to Public Deployment preparation.

**Completed in Phase 8:**
- Authentication: login, registration, email confirmation, forgot/reset password, session restore, unauthorized auto-logout
- Workspace management: workspace list, creation, overview, member management, role assignment, invitation flow, accept-invitation deep link
- Collection management: CollectionExplorer tree with real-time sync, folder expansion, create/rename/delete, request list
- Request execution: RequestExecutionPane — Send button, response viewer (body/headers/details tabs), JSON formatting, 1 MiB display limit, duration/size metadata
- Environment management: EnvironmentManager — list, create, edit variables, active environment selection
- Request history: HistorySection — timeline list, latency chart (Step 335), HistoryDurationChart (Recharts)
- Collection analytics: CollectionAnalyticsDashboard — method distribution, latency over time, top-N requests
- Real-time collaboration: RealtimeProvider, 12-event CollectionExplorer sync, presence indicators, connection status
- Notifications: NotificationProvider, NotificationBell panel, SignalR delivery, browser permission request
- Web settings: WebSettingsProvider, AppSettingsModal (6 sections), localStorage key `apihub:settings`, theme sync
- Global search: Cmd+K dialog, GlobalSearchService, debounce + AbortController, keyboard navigation
- Error / loading / empty states: extractErrorMessage utility, ErrorState, LoadingState, EmptyState, InlineError, Skeleton, global-error.tsx
- Responsive design: mobile sidebar drawer, CollectionExplorer tree/pane toggle, WebHeader, RequestExecutionPane, analytics/history, dialogs, settings bottom-sheet
- Security: CSP headers, CSRF protection, XSS mitigations (React auto-escaping, no innerHTML), security headers in next.config.ts
- Performance: dynamic imports per section, lazy GlobalSearchDialog, font preconnect, 1 MiB response body cap
- Accessibility: ARIA labels, role attributes, keyboard navigation, focus management, reduced-motion support

**Deferred from Phase 8 (documented in `docs/web/web-known-limitations.md`):**
- Request editor — inline editing of method, URL, headers, query params, body (read-only today; High priority)
- Request authentication config (Bearer, Basic, API key) — depends on request editor
- Refresh token in `localStorage` — move to `HttpOnly` cookie (requires backend change; release blocker)
- HTTPS enforcement for `NEXT_PUBLIC_API_URL` in production
- URL-based deep linking for sub-sections (collections, requests, environments)
- Command palette / slash commands
- Collection import/export
- `.env.example`

---

## Public Production Deployment
**Status: Next milestone — pending release-blocker resolution**

Before the application can be opened to public users, the following must be resolved:

1. **Refresh token → `HttpOnly` cookie** (backend change required)
2. **HTTPS enforcement guard** in `api.ts`
3. **Production API and infrastructure provisioning** (host, TLS, DNS)
4. **`.env.example`** documenting `NEXT_PUBLIC_API_URL` and any server-side variables
5. macOS code signing and notarization (desktop)
6. Release signing CI/CD pipeline
7. Update endpoint hosting (`releases.apihub.example.com`)
8. Windows and Linux bundle verification
9. Final security audit before first public release

No CI/CD pipeline is scoped yet — that will be addressed explicitly when deployment preparation begins.
