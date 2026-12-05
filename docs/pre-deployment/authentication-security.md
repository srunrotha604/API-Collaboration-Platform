# Authentication Security

> Step 348 — Pre-Deployment Readiness
> Last updated: 2026-12-05

---

## 1. JWT Signing and Validation

### Signing algorithm
- **Algorithm**: HMAC-SHA256 (`SecurityAlgorithms.HmacSha256`)
- **Key source**: `Jwt:Key` from configuration, never committed to source control
- **Key minimum length**: 32 bytes (256 bits) enforced at startup

### Startup guard (`Program.cs`)
The API refuses to start if `Jwt:Key` is:
- Absent or whitespace
- Starts with `CHANGE_THIS` (placeholder detection)
- Shorter than 32 bytes (UTF-8)

Production key must be supplied via the `Jwt__Key` environment variable or `appsettings.Local.json` (gitignored).

### Validation parameters (`Program.cs` → `AddJwtBearer`)
| Parameter | Value |
|---|---|
| `ValidateIssuer` | `true` |
| `ValidateAudience` | `true` |
| `ValidateLifetime` | `true` |
| `ValidateIssuerSigningKey` | `true` |
| `ClockSkew` | 30 seconds (overrides the .NET default of 5 minutes) |

ClockSkew of 30 seconds allows minor NTP drift without materially extending the token lifetime.

---

## 2. Access-Token Lifetime

**Current configured lifetime: 15 minutes** (`Jwt:ExpiryMinutes = 15` in `appsettings.json`).

**Rationale**: A 15-minute lifetime limits the window of exploitation if a token is stolen from memory or a log. Combined with silent refresh (the client auto-rotates before expiry), this is transparent to users while substantially reducing the blast radius of a compromised access token.

The `expiresIn` field in login/refresh responses correctly reflects the configured value. The `TokenManager` in the api-client begins refreshing 30 seconds before expiry.

---

## 3. Browser (Web) Cookie Architecture

### Why HttpOnly cookies

Storing the refresh token in `localStorage` exposes it to any JavaScript running on the page. An XSS vulnerability could silently exfiltrate the token. An HttpOnly cookie cannot be read by JavaScript.

### Cookie attributes

| Attribute | Value | Reason |
|---|---|---|
| `HttpOnly` | `true` | JavaScript cannot read or modify the cookie |
| `Secure` | `true` in production | Cookie only transmitted over HTTPS |
| `SameSite` | `Strict` | Cookie not sent on any cross-site request (CSRF protection) |
| `Path` | `/api/v1/auth` | Cookie scope limited to auth endpoints only |
| `MaxAge` | 7 days | Matches refresh-token database expiry |

**Cookie name**: `apihub_rt`

### Endpoints that set/clear the cookie

| Endpoint | Action |
|---|---|
| `POST /auth/login` | Set `apihub_rt` with the new refresh token |
| `POST /auth/refresh` | Rotate: clear old cookie, set new cookie |
| `POST /auth/logout` | Delete `apihub_rt` |

### Token source precedence (refresh and logout)
1. **Cookie** (`apihub_rt`) — used when present (browser tabs share the cookie jar, so concurrent tab refreshes use the latest rotated token)
2. **Request body** (`refreshToken` field) — used when cookie is absent (desktop client sending from OS keychain)

### Session restore on page reload
`initializeWebSession()` (`apps/web/src/lib/api.ts`) calls `POST /auth/refresh` with an empty body. The browser automatically includes the `apihub_rt` cookie. If the cookie is absent or expired the call returns 401, the user is shown as logged out, and the error is silently swallowed.

### What is no longer stored in localStorage

| Data | Previously | Now |
|---|---|---|
| Refresh token | `localStorage["apihub:refresh_token"]` | HttpOnly cookie (server-managed) |

The access token is still held only in-memory (the api-client's `TokenManager`). It is never written to localStorage.

---

## 4. CSRF Protection

Refresh and logout are the only endpoints that can be called using the cookie. Both are protected from CSRF by the `SameSite=Strict` attribute:

- A cross-site POST from `evil.com` to `api.apihub.com/api/v1/auth/refresh` is initiated by a third-party site. `SameSite=Strict` causes the browser to omit the cookie entirely from that request.
- The request arrives with no refresh token and is rejected with 401.

No antiforgery middleware is required because:
1. All protected API endpoints require a Bearer token (`Authorization: Bearer <access-token>`). Bearer tokens are not sent automatically by the browser — CSRF cannot forge them.
2. The only cookie-consuming endpoints are covered by `SameSite=Strict`.

---

## 5. Desktop (Tauri) Keychain Architecture

The desktop app stores the refresh token in the OS keychain via the `keyring` Rust crate (`src-tauri/src/lib.rs` → `secure_storage` commands). This is unaffected by the web cookie changes.

| Data | Storage |
|---|---|
| Refresh token | OS keychain (`keyring` Rust crate) |
| Access token | In-memory (`TokenManager`) |

Desktop auth flow:
1. **Login**: `POST /auth/login` with credentials → response body contains refresh token → saved to keychain via `onTokensUpdated`.
2. **Session restore**: `restoreDesktopSession()` → reads token from keychain → `POST /auth/refresh` with token in body → rotated token saved to keychain.
3. **Logout**: `desktopLogout()` → reads token from keychain → `POST /auth/logout` with token in body → token deleted from keychain.

The desktop makes no use of the HttpOnly cookie. `SameSite=Strict` does not affect Tauri fetch requests (not initiated by a cross-site context).

---

## 6. Refresh-Token Rotation and Reuse Detection

Implemented in `IdentityEndpoints.cs` and `RefreshTokenService.cs`.

### Rotation
Every successful `POST /auth/refresh`:
1. Validates the submitted token (hash lookup in `RefreshTokens` table).
2. Creates a new token in the same family (`FamilyId` is preserved).
3. Revokes the old token (`RevokedAt = now`, `ReplacedByTokenId = new id`).
4. Returns the new token.

### Reuse detection
If a token that has already been revoked (`IsRevoked = true`) is submitted:
- The entire token family is revoked immediately.
- The `apihub_rt` cookie is deleted.
- 401 is returned with message "Refresh token reuse detected. All sessions revoked."

This protects against stolen token replay: if an attacker steals a refresh token and uses it after the legitimate client already rotated it, all sessions are invalidated.

### Expiry
Refresh tokens expire after **7 days** (`Jwt:RefreshExpiryDays`). Expired tokens are rejected in the refresh endpoint before family lookup.

### Concurrent refresh race (known limitation)
Two browser tabs refreshing simultaneously may both submit the same token before either rotation completes, triggering false reuse detection and revoking all sessions. The proper fix (Redis distributed lock with a brief grace window) is deferred to a future step when the SignalR backplane is added.

---

## 7. Session Revocation

| Event | Revocation scope |
|---|---|
| `POST /auth/logout` | Entire token family |
| `POST /auth/reset-password` (success) | All token families for the user |
| Reuse detection | Entire token family |

Revocation sets `RevokedAt` on `RefreshToken` rows; expired and revoked rows can be pruned by a background job in a future step.

---

## 8. Account and Session Isolation

- Each login creates a new token family (`FamilyId = Guid.NewGuid()`).
- Multiple concurrent sessions (web + desktop, multiple devices) each have their own family and can be logged out independently.
- Password reset revokes ALL families for the user, forcing reauthentication everywhere.
- Email confirmation is required before login (`RequireConfirmedEmail = true`). In Development this is auto-confirmed.
- The `sub` claim in the JWT is the user's immutable `Id`. Reuse across accounts is impossible unless the database row is changed (not an application-layer concern).

---

## 9. Remaining Security Risks

| Risk | Severity | Notes |
|---|---|---|
| Access token theft from memory (XSS) | Medium | Access tokens are in-memory only (not localStorage). A page-level XSS can still read them from the running JS heap. The 15-minute lifetime limits exposure. No further mitigation without a backend token introspection endpoint. |
| Concurrent tab refresh race condition | Low | Detailed above. Mitigated once Redis backplane is added. |
| Refresh token in login/refresh response body | Low | The body contains the refresh token for desktop compat. A page-level XSS could read the response at the moment of login/refresh. The token is not persisted client-side; the attack window is milliseconds. Eliminating the body token entirely would require a separate desktop refresh flow. |
| `SameSite=Strict` on localhost (development) | None | `Secure` is false in Development (HTTP). `SameSite=Strict` still applies. No production impact. |
| Brute-force on `/auth/login` | Low | ASP.NET Identity lockout after 5 failures, 15-minute window. Consider rate limiting at the reverse proxy layer for production. |

---

## 10. Files Changed (Step 348)

| File | Change |
|---|---|
| `backend/src/ApiHub.Api/appsettings.json` | `Jwt:ExpiryMinutes` reduced from 60 to 15 |
| `backend/src/ApiHub.Api/Program.cs` | Added 32-byte key-length guard; `ClockSkew = 30s` |
| `backend/src/ApiHub.Api/Modules/Identity/Models/RefreshRequest.cs` | `RefreshToken` → `string?` (nullable) |
| `backend/src/ApiHub.Api/Modules/Identity/Services/RefreshTokenService.cs` | Injected `IOptions<JwtSettings>`; expiry reads `RefreshExpiryDays` from config |
| `backend/src/ApiHub.Api/Modules/Identity/Endpoints/IdentityEndpoints.cs` | Login/refresh/logout: HttpOnly cookie set/rotate/clear; `expiresIn` from config |
| `apps/web/src/lib/api.ts` | Removed all `localStorage` token storage; `initializeWebSession` uses empty-body refresh; `onTokensUpdated` is no-op |
| `apps/web/src/providers/AuthProvider.tsx` | `logout()` calls server without body; removed `getStoredRefreshToken` import |
| `packages/api-client/src/auth/auth.types.ts` | `RefreshRequest.refreshToken` → optional (`string?`) |
| `packages/api-client/src/auth/auth.service.ts` | `logout()` and `refresh()` accept optional body |
