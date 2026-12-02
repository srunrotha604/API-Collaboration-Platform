# Web Application Settings (Step 333)

## Overview

The web app provides an in-app settings modal accessible from the gear icon in the top header. Settings are persisted in the browser's `localStorage` under the key `apihub:settings` and apply immediately on change.

Settings are web-only preferences. Desktop-only options (`launchAtStartup`, `updates`, `releaseChannel`) are intentionally absent.

---

## Architecture

### Files

| File | Purpose |
|------|---------|
| `apps/web/src/lib/settings/web-settings.types.ts` | `WebSettings` interface |
| `apps/web/src/lib/settings/web-settings.defaults.ts` | `DEFAULT_WEB_SETTINGS` |
| `apps/web/src/lib/settings/web-settings.storage.ts` | `loadSettings`, `saveSettings`, `resetSettings` |
| `apps/web/src/providers/WebSettingsProvider.tsx` | Context provider + `useWebSettings()` hook |
| `apps/web/src/features/app-settings/AppSettingsModal.tsx` | Full settings modal component |
| `apps/web/src/features/app-settings/AppSettingsModal.css` | Modal styles (light + dark) |

### Provider tree (workspaces page)

```
WorkspaceProvider
  └─ WebSettingsProvider        ← new (Step 333)
       └─ RealtimeProvider
            └─ NotificationProvider
                 └─ AppShell
                      └─ WebHeader  ← gear icon opens AppSettingsModal
```

---

## Settings Schema

```typescript
interface WebSettings {
  appearance: {
    theme: "light" | "dark" | "system";   // synced to ThemeProvider on change
  };
  editor: {
    fontSize: number;        // 11–20px, default 14
    tabSize: number;         // 2 / 4 / 8, default 2
    wordWrap: boolean;       // default true
    minimap: boolean;        // default false
  };
  requests: {
    followRedirects: boolean;        // default false (stored only — backend enforces)
    timeoutMs: number;               // 5000–120000, default 30000 (stored only)
    responsePreviewLimit: number;    // 262144–5242880, default 1048576
  };
  general: {
    confirmBeforeDelete: boolean;    // default true
  };
}
```

---

## Persistence

- **Storage key**: `apihub:settings` in `localStorage`
- All reads/writes are wrapped in `try/catch` — a corrupt or missing entry silently falls back to defaults
- Validation on load: unknown values are clamped or replaced with defaults

---

## Settings Sections

### Appearance
- Theme toggle: Light / Dark / System (card selector)
- Changing theme calls `setTheme()` from `useTheme()` via `WebSettingsProvider`'s `useEffect` — no manual sync required

### Editor
- Font size selector (11–20 px)
- Tab size selector (2 / 4 / 8 spaces)
- Word wrap toggle
- Minimap toggle

### Requests
- Follow Redirects toggle _(stored preference; backend enforces actual redirect behavior)_
- Request Timeout selector (5–30 s) _(stored preference; server enforces its own limit)_
- Response Preview Limit selector (256 KB – 5 MB)

### General
- Confirm before delete toggle
- "Reset all settings to defaults…" shortcut (also in sidebar footer)

### Notifications
- Integrates directly with `useNotifications()` from `NotificationProvider` (Step 332)
- Browser permission banner: shows "Enable" on `"default"`, blocked message on `"denied"`, hidden on `"granted"`
- Browser notifications toggle: active only when permission is `"granted"`
- In-app notifications: shown as always-on (informational)

### Account
- Displays user email and user ID
- Sign out button — calls `logout()` and redirects to `/login`
- No password change UI: the backend provides `POST /auth/forgot-password` and `POST /auth/reset-password` for unauthenticated flows only; there is no authenticated change-password endpoint

---

## UX Behaviour

- **Immediate apply**: every change is saved to `localStorage` and reflected at once (theme, toggles, selects)
- **Close**: Escape key, clicking the overlay, or clicking the ✕ button
- **Reset confirmation**: clicking "Reset all settings…" shows a confirmation dialog before wiping defaults
- **Notifications section**: permission request is user-initiated only — the banner appears when permission is `"default"` but clicking it is required; no auto-request on page load

---

## Security Notes

- Settings contain no secrets or authentication tokens
- `localStorage` is per-origin and per-browser — not shared between users
- Notification permission request (`Notification.requestPermission()`) is called only on explicit user action from the Notifications settings panel
- Server-side security (request execution limits, auth) is never bypassed by client-side settings
