# Desktop Known Limitations

Recorded at Phase 7 completion (Step 319). Items are **not** marked complete until they are
actually resolved. Deferred work is tracked separately at the end of each section.

---

## Release Infrastructure

### 1. Public updater endpoint not configured
The update endpoint in `tauri.conf.json` is set to `https://releases.apihub.example.com/update/stable/{{target}}/{{arch}}/{{current_version}}`. This is a placeholder. No server exists at that address. OTA updates will silently fail until the endpoint is hosted and returns valid Tauri update JSON signed with the generated private key.

**What is needed:**
- Host a server that serves Tauri update manifests at the expected URL pattern.
- Sign each release artifact with `TAURI_SIGNING_PRIVATE_KEY` (the matching private key stored at `~/.tauri/apihub-signing.key`).
- Configure `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` as CI/CD secrets before any public release build.

### 2. Windows and Linux native builds not yet produced
Bundle targets are configured in `tauri.conf.json` (`msi`, `nsis`, `deb`, `rpm`, `appimage`) but no Windows or Linux builds have been produced or verified. These require platform-native CI runners (a macOS runner cannot cross-compile Windows or Linux installers).

**What is needed:**
- Windows runner for MSI and NSIS targets.
- Linux runner for deb, rpm, and AppImage targets.
- Verification of installer behaviour on each platform (install, uninstall, update flow).

### 3. macOS code signing and notarization not configured
The current build produces unsigned binaries. For distribution outside the App Store without triggering Gatekeeper warnings on end-user machines, the application must be:
- **Code-signed** with an Apple Developer ID certificate.
- **Notarized** via Apple's notary service.

Unsigned binaries can still be run by users who explicitly allow them in System Preferences, but unsigned distribution is not suitable for public release.

**What is needed:**
- Apple Developer ID Application certificate.
- Tauri `macOS.signingIdentity` and `macOS.entitlements` configured in `tauri.conf.json`.
- `APPLE_ID`, `APPLE_PASSWORD` (app-specific), and `APPLE_TEAM_ID` CI secrets for notarization.

### 4. Signing secrets must be securely managed
The minisign private key (`~/.tauri/apihub-signing.key`) must never be committed to source control (enforced by `.gitignore` rule `*.key`). Before any public release pipeline is established:
- Store the private key as an encrypted CI/CD secret.
- Rotate the key if it has ever been exposed.
- Document the key rotation procedure.

---

## Security

### 5. Production CSP allows localhost origins
`tauri.conf.json` `app.security.csp` includes `http://localhost:*` and `ws://localhost:*` in `connect-src`. These origins are needed in development but should not be present in production release builds. This was added for development convenience and was not moved to a dev-only override.

**Risk:** An attacker who can get the app to load attacker-controlled content could potentially make requests to localhost services on the user's machine.

**Fix required before public release:** Move `http://localhost:*` and `ws://localhost:*` to a CSP override in `tauri.dev.conf.json` only.

---

## Offline Functionality

### 6. Requests are not cached for offline access
`cached_requests_list` and `cached_requests_full` SQLite tables exist and `cacheManager` has read/write methods for them, but `SyncManager.syncWorkspace()` does not populate them. Opening a request while offline will fall through to the server and fail.

**Fix required:** Extend `SyncManager` to call `cacheManager.saveRequestList()` and `cacheManager.saveFullRequest()` during workspace sync passes, and to serve from cache when the network monitor reports offline status.

---

## Update Delivery

### 7. cancelCheck() cannot abort in-flight network requests
`UpdateService._abortController` is declared but never assigned. `cancelCheck()` resets the UI status to `idle` but the in-flight `tauri-plugin-updater` `check()` promise continues running. The settled value is ignored, so there is no visible bug — but it means rapid channel-switches or component unmounts during a check leave a dangling async operation.

**Constraint:** The `tauri-plugin-updater` `check()` API does not expose a cancellation mechanism. A proper fix requires either a wrapper that races the check against a cancellation promise, or upstream plugin support.

### 8. No background auto-check scheduler
`autoCheck` in settings triggers a check only when `UpdateSettings` mounts. There is no app-level scheduler (e.g. check once at startup or on a timer). Users who never open Settings will not see an update prompt.

**Fix required (Phase 8):** Add a startup-time check in `App.tsx` when `autoCheck` is enabled, with a throttle to avoid checking more than once per session.

### 9. No pre-install unsaved-changes warning
`downloadAndInstall()` from `tauri-plugin-updater` triggers an OS-managed application restart immediately after the download completes. There is no hook to warn the user about unsaved request data before the restart.

**Fix required (Phase 8):** Refactor to separate download and install steps, checking for unsaved state before calling the install step.

---

## Notifications

### 10. OS-level (system-tray/banner) notifications not implemented
`tauri-plugin-notification` is not installed. In-app notifications via SignalR work correctly. Users will not receive OS-level push notifications when the application is in the background.

**Fix required (Phase 8):** Install `tauri-plugin-notification`, add `notification:default` to `capabilities/default.json`, and wire up notification delivery in `notification-connection.ts` for selected event types.

---

## Authentication

### 11. No "session expired" toast on startup
When a stored refresh token is expired or revoked, `restoreDesktopSession()` silently falls through and shows the login screen. No message tells the user why they were logged out.

**Fix required:** Add a flag that `restoreDesktopSession` returns when it detects an expired/rejected token, and surface a toast ("Your session has expired — please sign in again") on the login screen.

---

## Production Configuration

### 12. No `.env.example` documenting required env vars
First-time developers have no reference for the required environment variables:
- `VITE_API_URL` — production API base URL
- `TAURI_SIGNING_PRIVATE_KEY` — base64-encoded minisign private key for release signing
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — passphrase for the private key (empty string if none)

**Fix required:** Add `.env.example` to `apps/desktop/` with these variables documented (with placeholder values, never real values).
