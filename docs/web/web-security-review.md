# Web Security Review — Step 338

**Date:** 2026-12-02  
**Scope:** `apps/web` (Next.js 16, React 19) and its `packages/api-client` dependency  
**Reviewer:** Step 338 security audit

---

## 1. Authentication and Session Security

### Findings

| Severity | Finding | Status |
|----------|---------|--------|
| High | Refresh token stored in `localStorage` | Documented risk — backend change required |
| Info | Access token kept in-memory only (TokenManager) | Existing protection |
| Info | Concurrent refresh serialized via `refreshPromise` deduplication | Existing protection |
| Info | Expired session clears state and redirects to `/login?session=expired` | Existing protection |
| Info | Logout revokes server session before clearing local state | Existing protection |

### Refresh Token in localStorage — Detail

**File:** `apps/web/src/lib/api.ts`, key `apihub:refresh_token`

`localStorage` is accessible to any JavaScript running on the page. If an XSS vulnerability is ever introduced, an attacker can read the refresh token and obtain long-lived access to the account without the user's knowledge.

**Recommended fix (requires backend work):**
1. Modify the backend `/auth/login` and `/auth/refresh` endpoints to set the refresh token in an `HttpOnly; Secure; SameSite=Strict` cookie instead of returning it in the JSON body.
2. Remove `REFRESH_TOKEN_KEY` from `api.ts`.
3. The browser will send the cookie automatically; no frontend change is needed beyond stripping the token from the JSON response.

This is deferred because it requires backend changes (outside this step's scope). Until then, the XSS mitigations in §3 and the CSP in §6 are the primary compensating controls.

### SignalR access token in query string

SignalR passes the JWT as `access_token` query parameter during the WebSocket upgrade. This is a known SignalR constraint — WebSocket connections cannot carry custom headers. The token is therefore visible in browser network logs and server access logs during the upgrade request. The window is brief (access tokens expire in minutes) and is a standard trade-off for SignalR. Mitigation: short access-token lifetime, server-side log access control.

---

## 2. Authorization and Access Control

### Findings

| Severity | Finding | Status |
|----------|---------|--------|
| Info | Frontend permission helpers (`workspace-permissions.ts`) explicitly labelled as UX-only | Existing protection |
| Info | All destructive operations (delete workspace, remove member) go through authenticated backend endpoints | Existing protection |
| Info | Workspace and resource IDs are GUIDs — not sequentially guessable | Existing protection |

No authorization bypasses were found in the frontend. The pattern is correct: the frontend hides/disables UI elements based on role, but every backend route enforces authorization independently. Changing a workspace or resource ID in a request without matching membership returns 403 from the backend.

---

## 3. XSS and Browser Security

### Findings

| Severity | Finding | Status |
|----------|---------|--------|
| Medium | `dangerouslySetInnerHTML` in `layout.tsx` for theme initialization | Acceptable — static string, documented |
| Info | Response bodies rendered in `<pre>` (text, not HTML) | Existing protection |
| Info | Error messages sanitized through `extractErrorMessage()` for 5xx | Existing protection |
| Info | No Markdown renderer present | N/A |

### Theme Script — Detail

**File:** `apps/web/src/app/layout.tsx:38`

```tsx
<script dangerouslySetInnerHTML={{ __html: themeScript }} />
```

`themeScript` is a **static string literal** defined at module scope; it never incorporates user input. The risk is low. This does require `script-src 'unsafe-inline'` in the CSP (see §6). The long-term improvement is nonce-based CSP via Next.js middleware, which would allow this inline script while blocking injected ones.

### Response body rendering

API response bodies are displayed inside `<pre>` elements, not via `innerHTML`. React escapes text content automatically, so a response containing `<script>` tags will render as literal text. No XSS risk in the current implementation.

### Error message safety

The `extractErrorMessage()` utility:
- Returns generic messages for all 5xx responses.
- For 4xx, uses the backend `detail`/`title` field which is controlled by the server.
- Generic JS errors use `err.message` directly — these come from the fetch API (e.g. "Failed to fetch") and do not include user-controlled content.

---

## 4. Sensitive Data Protection

### Findings

| Severity | Finding | Status |
|----------|---------|--------|
| High | Refresh token in `localStorage` | Documented risk — see §1 |
| Medium | `console.error` in error boundaries exposes full error objects | Acceptable for dev tool |
| Low | Invitation token stored in `sessionStorage` briefly during redirect | Acceptable |
| Info | Secret environment variable values not returned by backend | Existing protection |
| Info | Environment export API called with `includeSecrets=false` | Existing protection |

### Error boundary console.error

**Files:** `apps/web/src/app/error.tsx`, `apps/web/src/app/global-error.tsx`

Both boundaries call `console.error(error)` before rendering. The full error object (including stack trace) is visible in the browser developer tools. For a developer-facing tool like APIHub this is intentional and appropriate — developers need stack traces. If a third-party error tracking SDK (Sentry, etc.) is added in the future, it must be configured to sanitize sensitive fields (tokens, passwords, request bodies) before transmission.

### Invitation token in sessionStorage

**File:** `apps/web/src/app/accept-invitation/page.tsx:32`

The token is stored only to survive a login redirect, removed immediately after acceptance, and scoped to `sessionStorage` (cleared when the tab closes). This is acceptable for a one-time, short-lived token.

### Secret environment variables

The `EnvironmentManager` correctly handles secrets:
- `toRows()` replaces secret values with empty string on display.
- The export function passes `includeSecrets=false` to the backend.
- Input fields for secrets use `type="password"` with an explicit reveal toggle.

---

## 5. API and Network Security

### Findings

| Severity | Finding | Status |
|----------|---------|--------|
| Medium | No HTTPS enforcement in frontend — API base URL can be HTTP | Environment config issue |
| Info | `NEXT_PUBLIC_API_URL` defaults to `http://localhost:5072` in `.env.local` | Dev-only default |
| Info | Request cancellation implemented via AbortController in search service | Existing protection |
| Info | All API calls send Bearer token via `Authorization` header | Existing protection |

### HTTPS in production

The frontend does not validate that `NEXT_PUBLIC_API_URL` uses HTTPS. In production, `NEXT_PUBLIC_API_URL` must be set to an `https://` URL. The `http://` default in `.env.local` is acceptable for local development but must not be used in a production build. Recommendation: add a startup check or CI lint rule that rejects an HTTP API base URL in production builds.

---

## 6. Content Security Policy and Security Headers

### Before this step

No security headers were set. The `next.config.ts` had no `headers()` function.

### After this step — headers added to `next.config.ts`

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'unsafe-inline';
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  connect-src 'self' <NEXT_PUBLIC_API_URL> <ws-equivalent>;
  img-src 'self' data:;
  object-src 'none';
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self'

X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

### Known gap: `'unsafe-inline'` in script-src

Next.js 16 injects inline hydration scripts, and the theme-initialization script uses `dangerouslySetInnerHTML`. Both require `'unsafe-inline'`. This weakens the XSS protection the CSP would otherwise provide for scripts.

**Recommended future improvement:** Implement nonce-based CSP via Next.js middleware. The middleware generates a nonce per request, sets it on the CSP header, and passes it to the page via a React context or global variable. The theme script receives the nonce attribute; Next.js hydration scripts are automatically nonce-tagged. This is a non-trivial change requiring middleware plumbing and is deferred.

---

## 7. Dependencies

### Before this step

| Package | Severity | Advisory |
|---------|----------|---------|
| `cross-spawn` 7.0.0–7.0.6 | Critical | GHSA-ghv9-86vm-4v8m — command injection on Windows in batch-file spawning |

**Note:** `cross-spawn` is a transitive dev dependency used by build tooling (not shipped to browsers). The runtime application is not affected. Exploitation requires running a malicious build on Windows.

### After this step

```
npm audit: 0 vulnerabilities found
```

`npm audit fix --workspace=@apihub/web` updated `cross-spawn` to a patched version.

---

## 8. Summary

### Vulnerabilities Fixed

| # | Severity | Finding | Fix |
|---|----------|---------|-----|
| 1 | High | No security headers (no CSP, no X-Frame-Options, etc.) | Added `headers()` to `next.config.ts` |
| 2 | Medium | Open redirect bypass via `//evil.com` protocol-relative URL | Tightened regex to `/^\/(?!\/)/` in `login/page.tsx` |
| 3 | Low | SignalR `LogLevel.Information` logged connection events including auth context to browser console | Changed to `LogLevel.Warning`; removed `console.info` calls from `workspace-manager.ts` |
| 4 | Critical (dev) | `cross-spawn` critical CVE in dev dependencies | Fixed via `npm audit fix` |

### Existing Protections (No Changes Needed)

- Access tokens are in-memory only (not persisted); expire in minutes.
- Concurrent token refresh serialized — no double-refresh race.
- Logout sends server-side revocation before clearing client state.
- Expired-session handler clears all tokens and forces a full navigation to `/login`.
- All server responses rendered as text, not HTML — no XSS via response bodies.
- Error boundaries return generic messages for 5xx; never expose server internals in UI.
- Frontend permission helpers are explicitly marked as UX-only; backend enforces all authorization.
- Secret environment variable values are never returned by the backend or included in exports.
- Redirect target sanitized against an allow-list (`/workspaces` fallback for anything invalid).

### Remaining Risks

| Risk | Severity | Recommended Fix | Owner |
|------|----------|----------------|-------|
| Refresh token in `localStorage` — readable by XSS | High | Move to `HttpOnly; Secure; SameSite=Strict` cookie (backend + frontend) | Backend + Frontend |
| `script-src 'unsafe-inline'` weakens CSP XSS protection | Medium | Nonce-based CSP via Next.js middleware | Frontend |
| No HTTPS enforcement for `NEXT_PUBLIC_API_URL` in production | Medium | CI lint rule or startup guard rejecting `http://` in production | DevOps / CI |
| Access token visible in network logs during SignalR WS upgrade | Low | Known SignalR limitation; mitigate with short token lifetime | Backend |
| `console.error` in error boundaries exposes stack traces | Low | Sanitize before sending to any third-party error tracker | Frontend (when tracking added) |

### Build Result

See §9 below.

---

## 9. Backend Dependencies

The following security properties **require backend enforcement**:

- All authorization (workspace membership, role, ownership) validated server-side.
- Secret environment variable values never returned in API responses.
- Refresh token revocation on logout via `/api/v1/auth/logout`.
- JWT signature verification; short access-token lifetime.
- Rate limiting on auth endpoints to prevent brute force.

The frontend cannot and does not substitute for any of these controls.
