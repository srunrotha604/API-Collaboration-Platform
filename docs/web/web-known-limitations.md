# Web Application — Known Limitations

**Date:** 2026-12-03  
**Phase:** 8 — Web Application Completion  
**Status:** Phase complete; limitations documented below are deferred to future phases or require backend changes.

---

## 1. Incomplete Functionality

### Request editor (read-only)
The web request execution pane shows the saved method, name, and URL and allows one-click execution. It does not provide an inline editor for:
- HTTP method (GET, POST, etc.)
- URL with variable substitution preview
- Headers (add, edit, remove key-value pairs)
- Query parameters (key-value editor)
- Request body (raw, JSON, form-data, multipart)
- Request authentication config (Bearer token, Basic auth, API key)

**Impact:** Users who need to modify request details must use the desktop application or the API directly. The web app is suitable for executing saved requests but not for authoring them.  
**Workaround:** Use the desktop app to author requests; the web app will reflect the saved state via real-time sync.  
**Priority:** High — the core API-client workflow.

---

### No URL-based deep linking

All authenticated content lives on `/workspaces`. Section, collection, folder, and request selection is managed via `useState` in the page component. Consequences:

- Browser back/forward does not navigate between sections.
- Bookmarks and direct URLs only land on the workspace overview.
- Sharing a link to a specific request or collection is not possible.

**Workaround:** Share the workspace name and collection name verbally; use Global Search (Cmd+K) to navigate on arrival.  
**Priority:** Medium.

---

### No command palette / slash commands

The web app registers only one global keyboard shortcut: **Cmd+K / Ctrl+K** opens the Global Search dialog. There is no slash-command system (e.g. `> New collection`, `> Go to settings`), no keyboard shortcut to send the selected request, and no shortcut help overlay.

**Workaround:** Use sidebar navigation and the Send button.  
**Priority:** Low.

---

### No offline capability

The web application has no service worker and no offline cache. All API calls require an active network connection. Navigating to the app while offline shows a browser error page.

**Workaround:** Use the desktop application, which has an SQLite-based offline cache.  
**Priority:** Low — the desktop app covers offline use.

---

### No collection import/export in the web UI

The desktop app supports importing/exporting collections (Postman v2.1 format). This feature is not available in the web UI.

**Priority:** Low.

---

## 2. Backend Dependencies

### Request execution requires a reachable API server

The execution engine runs server-side. `POST .../execute` resolves environment variables and forwards the request from the backend host, not the user's browser. If the target API is on `localhost` or a private network not reachable from the backend server, execution will fail.

**Workaround:** Use the desktop app for requests that target local or private endpoints.

---

### No cross-collection server-side search

Global Search fetches collections and runs `GET .../requests/search` per collection (up to 5 collections, 8 results each). There is no backend endpoint that searches across all collections in a workspace in a single call.

**Impact:** In workspaces with many collections, search results may be incomplete.

---

## 3. External Integrations Not Configured

| Integration | Status |
|-------------|--------|
| Email (SMTP) | Configured via backend; frontend depends on backend being configured |
| OAuth / social login | Not implemented in either frontend or backend |
| Webhook delivery | No webhook UI in the web application |

---

## 4. Known Browser Compatibility Issues

| Issue | Detail |
|-------|--------|
| `navigator.clipboard.writeText` requires HTTPS or localhost | The response body copy button silently fails if the page is served over HTTP without a localhost origin. |
| `Notification.requestPermission()` | Browser notification permission is requested on first sign-in. Some browsers (Firefox) require a user gesture to show the permission dialog; the web app calls it on page load, which may be silently blocked. |
| SignalR WebSocket fallback | SignalR uses WebSockets with long-polling fallback. Some enterprise proxies strip WebSocket upgrade headers; the fallback works but adds reconnect latency. |

---

## 5. Security Limitations (Deferred)

### Refresh token in `localStorage`

The refresh token is stored under the key `apihub:refresh_token` in `localStorage`. This is accessible to any JavaScript on the page. If an XSS vulnerability is introduced, an attacker can read the refresh token and obtain long-lived account access.

**Required fix:** Backend change — move refresh token delivery to an `HttpOnly; Secure; SameSite=Strict` cookie. No frontend change is needed once the backend is updated.  
**Current mitigations:** React auto-escaping, CSP headers, no `innerHTML` / `dangerouslySetInnerHTML` calls.  
**Priority:** High before public production deployment.

---

### HTTPS not enforced for `NEXT_PUBLIC_API_URL`

The app does not validate that the API base URL uses HTTPS in production. An operator who sets `NEXT_PUBLIC_API_URL=http://...` in a production environment will unknowingly serve auth tokens over plain HTTP.

**Fix:** Add a startup guard in `api.ts` that throws in non-development environments when the URL scheme is `http://`.  
**Priority:** Medium.

---

### No `.env.example`

There is no `.env.example` documenting required environment variables. New developers must derive them from the codebase.

**Required variable:** `NEXT_PUBLIC_API_URL` — the base URL of the APIHub backend API.  
**Priority:** Low — documentation gap.

---

## 6. Deferred Improvements

| Item | Priority | Notes |
|------|----------|-------|
| Request editor (headers, body, params) | High | Core unimplemented workflow |
| Request authentication config (Bearer, Basic, API key) | High | Depends on request editor |
| URL-based deep linking | Medium | Requires router migration to URL-driven state |
| `No URL set` → redirect guard on `/login` for authenticated users | Low | Auth guard UX improvement |
| Nonce-based CSP via Next.js middleware | Low | Hardened CSP; non-trivial plumbing |
| Syntax highlighting in response viewer | Low | `shiki` or `prism` on demand |
| JSON web worker for large response formatting | Low | Reduces jank for >500 KB bodies |
| Collection virtualization for large workspaces | Low | `react-virtual` if 100+ collections |
| Keyboard shortcut: Cmd+Enter to send request | Medium | Quality-of-life |
| Keyboard shortcut help overlay (`?`) | Low | Discoverability |
| Collection import/export | Low | Parity with desktop |
| Tab coordination (logout propagation) | Low | 401 fallback currently handles it |
| Version-conflict detection for concurrent edits | Low | Last SignalR event wins today |

---

## 7. Release-Blocking Issues

The following items must be resolved before the web application can be opened to the public:

| Blocker | Detail |
|---------|--------|
| **Refresh token in `localStorage`** | Move to `HttpOnly` cookie — requires backend change |
| **HTTPS enforcement for API URL** | Add startup guard rejecting `http://` in production |
| **Production infrastructure** | The app currently targets `http://localhost:5072`; a production API host, TLS certificate, and DNS entry are required |
| **`.env.example`** | Required for any operator deploying the application |

Items marked as "High" deferred improvements (request editor, auth config) are significant feature gaps but are not security blockers. They should be addressed in a follow-on phase rather than holding the initial public release.
