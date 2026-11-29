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
**Status: Next**

Complete the web application counterpart to the desktop application. Bring feature parity across
auth, workspace management, collection/request editing, real-time collaboration, and settings.

---

## Public Deployment
**Status: Deferred — pending Phase 7 (desktop) and Phase 8 (web) completion**

Public deployment preparation includes:
- Production API and infrastructure provisioning
- macOS code signing and notarization
- Release signing CI/CD pipeline
- Update endpoint hosting
- Windows and Linux bundle verification
- Security audit before first public release

This milestone is not started until both the Desktop and Web application phases are complete and
all production-blocking known limitations are resolved.
