# Web Authentication

Step 322 — authentication lifecycle, token security, and session management.
Build status: **TypeScript clean · 10 static routes**

---

## 1. Authentication Architecture

### Technology stack
- **HTTP client**: `fetch` via `ApiClient` in `@apihub/api-client`
- **Token management**: `TokenManager` (in-memory access token + refresh callback)
- **Session management**: `AuthSession` (wraps login/logout/getCurrentUser)
- **Services**: `AuthService` — all calls via `api.authService.*`
- **React integration**: `AuthProvider` → `useAuth()` hook

### Component map
```
createApiClient()          (packages/api-client/src/create-api-client.ts)
  ├─ publicClient           raw fetch, no auth header
  ├─ authenticatedClient    fetch + Bearer token injection
  ├─ TokenManager           in-memory token store + proactive refresh
  ├─ AuthService            REST calls to /api/v1/auth/*
  ├─ AuthSession            login / getCurrentUser / clearSession
  └─ [all other services]   use authenticatedClient

apps/web/src/lib/api.ts
  ├─ api singleton          created once, never recreated
  ├─ initializeWebSession() restore session from localStorage on page load
  ├─ clearWebSession()      remove refresh token on logout
  ├─ getStoredRefreshToken() read stored token for server-side logout
  └─ setUnauthorizedHandler() allow AuthProvider to react to 401s

apps/web/src/providers/AuthProvider.tsx
  └─ AuthProvider           React context, initializes session, exposes login/logout
```

---

## 2. Backend Endpoints

All endpoints live under `/api/v1/auth/`.

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/v1/auth/register` | POST | Create account; returns `confirmationToken` in dev |
| `/api/v1/auth/login` | POST | Credentials → `accessToken + refreshToken` |
| `/api/v1/auth/refresh` | POST | Exchange refresh token → new token pair |
| `/api/v1/auth/logout` | POST | Revoke refresh token server-side |
| `/api/v1/auth/me` | GET | Authenticated → `{ userId, email }` |
| `/api/v1/auth/confirm-email` | POST | Verify email token |
| `/api/v1/auth/forgot-password` | POST | Request password reset email |
| `/api/v1/auth/reset-password` | POST | Submit new password with recovery token |

---

## 3. Token Storage Strategy

### Access token
- **Storage**: in-memory only (`TokenManager.accessToken`)
- **Lifetime**: as specified by `expiresIn` from the server (typically short, e.g. 15 min)
- **Refresh buffer**: proactively refreshed 30 seconds before expiry
- **Loss on page refresh**: by design — restored via refresh token exchange on startup

### Refresh token
- **Storage**: `localStorage` under key `apihub:refresh_token`
- **Persistence**: survives page refresh and browser restart until explicitly cleared
- **Loss protection**: removed on logout, on 401, and when the refresh exchange fails

### Why localStorage (not httpOnly cookies)
HttpOnly cookies would prevent JavaScript from reading the refresh token and reduce XSS exposure. This requires backend changes:
1. Server sets `Set-Cookie: refreshToken=...; HttpOnly; Secure; SameSite=Strict` on `/auth/login` and `/auth/refresh`
2. Server reads the cookie from the cookie jar instead of the JSON body
3. Server clears the cookie on `/auth/logout`

The current backend accepts the refresh token only as a JSON body parameter, so httpOnly cookies cannot be used without backend changes. This is documented as a future improvement.

**Current risk**: the refresh token in `localStorage` is accessible to any JavaScript running on the same origin. The practical risk is low when Content Security Policy prevents inline script injection and no third-party scripts run on the same origin. This matches the security profile of the web app as deployed.

### CSRF
CSRF is not a concern here. The refresh token is in `localStorage` (not a cookie), so cross-site requests cannot read or use it. The `Content-Type: application/json` header on API calls also fails browser preflight requirements for simple-request attacks.

### Tokens in logs
- `AuthProvider` catches all errors silently — no token values are logged
- `ApiClient` logs nothing
- `error.tsx` logs the error object via `console.error` — this never includes tokens since they are not part of the error shape

---

## 4. Session Lifecycle

### Scenario 1: Login
1. User submits credentials on `/login`
2. `login()` → `authSession.login({ email, password })`
3. `AuthService.login()` → `POST /api/v1/auth/login` → `{ accessToken, refreshToken, ... }`
4. `tokenManager.setTokens()` stores tokens in-memory and fires `onTokensUpdated` → saves refresh token to localStorage
5. `AuthService.getCurrentUser()` → `GET /api/v1/auth/me` → `{ userId, email }`
6. `setUser(currentUser)` → React re-renders, `useEffect` redirects to `/workspaces`

### Scenario 2: Page refresh (session restore)
1. `AuthProvider.initialize()` runs on mount
2. `initializeWebSession()` reads `localStorage["apihub:refresh_token"]`
3. If present: `POST /api/v1/auth/refresh` → new token pair → `tokenManager.setTokens()` → fires `onTokensUpdated` → updates localStorage
4. `authSession.getCurrentUser()` → `tokenManager.isAuthenticated` is now true → `GET /api/v1/auth/me`
5. `setUser(currentUser)` → session restored

If no refresh token exists or the refresh call fails:
- `initializeWebSession()` removes the stale token and returns
- `authSession.getCurrentUser()` returns null (no tokens)
- `setLoading(false)` → page renders unauthenticated

### Scenario 3: Access token expires during use
1. `authenticatedClient.request()` calls `tokenManager.getAccessToken()`
2. `TokenManager` detects `Date.now() >= expiresAt - 30_000`
3. Calls `refreshCallback(this.refreshToken)` → `POST /api/v1/auth/refresh`
4. On success: `setTokens()` updates in-memory state + localStorage
5. Returns new access token → original request proceeds

### Scenario 4: Concurrent requests at expiry
Multiple simultaneous API calls all call `tokenManager.getAccessToken()` at the same time. `TokenManager` has a single `refreshPromise`: only one refresh request is made. All callers await the same promise.

### Scenario 5: Refresh token expired or revoked
1. `tokenManager.getAccessToken()` tries to refresh → `POST /api/v1/auth/refresh` returns 401 or 400
2. `TokenManager.refreshCallback` throws → `catch` block calls `this.clear()` and rethrows
3. `authenticatedClient` receives the error, fires `onUnauthorized()`
4. `unauthorizedHandler` in `AuthProvider`: `tokenManager.clear()` + `clearWebSession()` + `setUser(null)` + `window.location.replace("/login?session=expired")`
5. Login page shows "Your session has expired. Please sign in again." banner

### Scenario 6: 401 from any authenticated call
Same as Scenario 5 — `ApiClient` calls `onUnauthorized()` on any 401 response before throwing.

### Scenario 7: Logout
1. `logout()` in `AuthProvider` reads stored refresh token from localStorage
2. `api.authService.logout({ refreshToken })` → `POST /api/v1/auth/logout` (server revocation)
3. Even if the server call fails, `authSession.clearSession()` + `clearWebSession()` + `setUser(null)` clear local state
4. React re-renders → `WorkspacesPage` redirects to `/login`

### Scenario 8: Account switching
No dedicated "switch account" flow exists. The user logs out (Scenario 7) then logs in with different credentials (Scenario 1).

---

## 5. Route Protection

| Route | Protection |
|---|---|
| `/` | Public — no auth required |
| `/login` | Redirect to `/workspaces` if `user` is non-null |
| `/register` | Redirect to `/workspaces` if `user` is non-null |
| `/confirm-email` | Public — no auth required |
| `/forgot-password` | Public — no auth required |
| `/reset-password` | Public — no auth required |
| `/workspaces` | Redirect to `/login` if `user` is null |

All protection is client-side via `useEffect` + `router.replace`. A direct navigation to `/workspaces` renders the page shell for one React cycle before the redirect fires. This is a known limitation of client-side auth guard; fixing it requires httpOnly cookie sessions (a backend change).

---

## 6. Authentication UX Review

### Login
- Form component (`AuthForm` in `@apihub/ui`): email, password, error state, loading state
- Error message: "Unable to sign in. Check your credentials and try again." — generic by design (no credential enumeration)
- Session expired: navigated to `/login?session=expired` → "Your session has expired. Please sign in again." banner
- Redirect if already authenticated: `useEffect` guard → `router.replace("/workspaces")`

### Registration
- `RegisterForm`: display name, email, password (`minLength=8`), error state
- On success: navigates to `/confirm-email?email=...&token=...` (token only in dev)
- Error: "Unable to create your account. Please try again."

### Email confirmation
- `ConfirmEmailForm`: pre-fills email/token from URL params
- On success: shows "Your email has been confirmed. You can now sign in." — user navigates manually via `AuthNavigation`

### Forgot password
- `ForgotPasswordForm`: email field
- On success: "If an eligible account exists, password recovery instructions will be sent." (non-enumerating)

### Reset password
- `ResetPasswordForm`: email, recovery token, new password, confirm password
- Client-side password match validation before API call
- On success: "Password reset successfully. You can now sign in." — user navigates manually

### Logout
- No confirmation dialog — appropriate for a development tool
- Instant, with server-side revocation

---

## 7. Security Considerations

| Consideration | Status |
|---|---|
| Access token in memory only | ✓ |
| Refresh token in localStorage | Acceptable — no backend cookie support yet |
| HttpOnly cookie upgrade path | Requires backend changes — documented, deferred |
| CSRF | Not applicable — JSON body, not cookies |
| Credential enumeration | Avoided — generic error messages on login/forgot-password |
| Tokens in logs | ✓ None |
| Concurrent refresh deduplication | ✓ Single `refreshPromise` |
| Stale token cleared on 401 | ✓ Both in-memory and localStorage |
| Server-side revocation on logout | ✓ |
| Session expired navigation | ✓ with user-visible banner |

---

## 8. Remaining Limitations

| Limitation | Priority | Resolution |
|---|---|---|
| Refresh token in localStorage (not httpOnly cookie) | Medium | Requires backend: Set-Cookie on login/refresh, cookie-based refresh endpoint |
| Client-side-only route protection | Medium | Requires backend: httpOnly session cookies read by middleware |
| No "remember me" option | Low | Requires backend: long-lived vs short-lived refresh tokens |
| `GET /api/v1/auth/me` returns only `{ userId, email }` | Low | `displayName` and avatar not available without backend change |
| No email verification gate on login | Low | Unconfirmed accounts can still obtain tokens |

---

## 9. Files

| File | Role |
|---|---|
| `packages/api-client/src/auth/token-manager.ts` | In-memory token storage, proactive refresh, concurrent deduplication |
| `packages/api-client/src/auth/auth-session.ts` | login / getCurrentUser / clearSession |
| `packages/api-client/src/auth/auth.service.ts` | REST calls to all /auth/* endpoints |
| `packages/api-client/src/create-api-client.ts` | Wires TokenManager + AuthSession + services |
| `apps/web/src/lib/api.ts` | Singleton, session persistence helpers, service exports |
| `apps/web/src/providers/AuthProvider.tsx` | React context, session init, unauthorized handler, login/logout |
| `apps/web/src/app/login/page.tsx` | Login form + session-expired banner |
| `apps/web/src/app/register/page.tsx` | Registration form + redirect on success |
| `apps/web/src/app/confirm-email/page.tsx` | Email confirmation with pre-filled URL params |
| `apps/web/src/app/forgot-password/page.tsx` | Password reset request |
| `apps/web/src/app/reset-password/page.tsx` | Password reset with token |

---

## 10. Build Result

```
✓ Compiled successfully
✓ TypeScript clean
✓ 10 static routes — no errors, no warnings
```
