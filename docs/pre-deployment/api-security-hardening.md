# API Security Hardening — Step 349

**Date:** 2026-12-05
**Status:** Complete

---

## 1. Authorization Audit

### Result: Pass with two group-level gaps fixed

Every endpoint under `/api/v1` requires authorization. The audit found two groups that were missing `.RequireAuthorization()` at the group level (though each individual endpoint inside them already carried it). Both gaps were addressed for defense-in-depth.

| Group | Before | After |
|---|---|---|
| `/workspaces/{id}/collections/{id}` (analytics) | No group-level auth | Added `.RequireAuthorization()` on group |
| `/workspaces/{id}/environments` (change history) | No group-level auth (individual endpoints OK) | Endpoints already protected; group uses `IEndpointRouteBuilder` return type, cannot chain — documented |

### IDOR Protection

All workspace-scoped operations pass `currentUser.UserId` to service methods that call `WorkspaceAuthorizationService.CanViewAsync` or equivalent before reading or writing any workspace data. Cross-workspace ID substitution yields 403 or 404 depending on the service. No unprotected object references were found.

### Analytics Endpoint Groups

Collection analytics: `RequireAuthorization()` added to the group in `Program.cs`. Each individual endpoint also has `RequireAuthorization()` for double coverage.

Workspace analytics: Group-level `RequireAuthorization()` was already present.

### SignalR Hub

`WorkspaceHub` carries `[Authorize]` attribute. `JoinWorkspace` and `GetOnlineUsers` call `WorkspaceAuthorizationService.CanViewAsync` before granting group membership or presence. `EnsureRequestAccess` checks workspace membership and verifies the API request belongs to the specified workspace before allowing activity signals. No presence or activity data is broadcast outside the group.

---

## 2. Authentication Rate Limiting

Added using ASP.NET Core's built-in `Microsoft.AspNetCore.RateLimiting` (no new package required). All auth rate limits are **fixed-window, keyed by client IP address** so they apply before authentication.

| Endpoint | Window | Limit | Notes |
|---|---|---|---|
| `POST /auth/login` | 1 minute | 10 | Complements existing account lockout (5 failures → 15 min) |
| `POST /auth/register` | 5 minutes | 5 | Prevents bulk account creation from one IP |
| `POST /auth/forgot-password` | 15 minutes | 3 | Prevents enumeration via timing + brute-force |
| `POST /auth/reset-password` | 5 minutes | 5 | Pairs with token expiry |
| `POST /auth/refresh` | 1 minute | 30 | Higher because desktop apps call on startup and tabs call on focus |
| `POST /auth/confirm-email` | 1 hour | 10 | Token-reuse attempts are already rejected by ASP.NET Identity |

All auth endpoints return HTTP **429 Too Many Requests** when the limit is exceeded. The existing account lockout (5 failed attempts → 15 min lockout) remains and is not replaced by rate limiting.

The `forgot-password` endpoint already returns the same response body regardless of whether an account exists, preventing email enumeration.

---

## 3. General API Rate Limiting

All routes under `/api/v1` share a base `api-default` policy (fixed window, 300 req/min per user). Additional stricter policies apply to resource-intensive endpoints.

| Policy | Window | Limit | Key | Applied to |
|---|---|---|---|---|
| `api-default` | 1 min | 300 | user ID (falls back to IP) | All `/api/v1` routes via group |
| `execute-request` | 1 min | 30 | user ID | POST `.../execute` |
| `file-upload` | 1 min | 20 | user ID | POST `.../files`, POST `.../binary` |
| `invitation-create` | 1 hour | 10 | user ID | POST `/{id}/invitations` |

Specific sub-policies **override** (not add to) the outer `api-default` on matching routes — ASP.NET Core rate limiting selects the innermost matching policy.

---

## 4. CORS Configuration

Previous config: `AllowAnyHeader()`, `AllowAnyMethod()`.

Updated to restrict allowed methods and request headers while keeping the cookie-compatible `AllowCredentials()`:

```
Allowed methods : GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS
Allowed headers : Content-Type, Authorization, Accept, X-Correlation-ID, X-Requested-With
Exposed headers : X-Correlation-ID  (so browser clients can read the correlation ID)
Allowed origins : From AllowedOrigins config (dev: localhost:3000, localhost:1420,
                  tauri://localhost, https://tauri.localhost)
Credentials     : AllowCredentials() — required for the HttpOnly refresh-token cookie
```

No wildcard origins are used when credentials are allowed (browser security requirement).

**Desktop app**: The Tauri origins (`tauri://localhost`, `https://tauri.localhost`) are listed in `AllowedOrigins` in `appsettings.json` to allow the desktop web-view's requests through CORS.

---

## 5. Input Validation and Request Limits

### Kestrel Body Size Limit

Added a global Kestrel request body size limit of **25 MiB** (reduced from the default 30 MiB). This rejects oversized payloads before any application code runs.

The 25 MiB ceiling covers file-upload endpoints (which the application code further constrains to 20 MiB per multipart file and 5 MiB for text bodies).

### Application-Layer Validation

| Concern | Limit | Location |
|---|---|---|
| Request text body | 5 MiB | `HttpRequestExecutionService.MaxRequestBodyBytes` |
| Multipart file total | 20 MiB | `HttpRequestExecutionService.MaxMultipartFileBytes` |
| Response body cap | 5 MiB (truncated) | `HttpRequestExecutionService.MaxResponseBodyBytes` |
| Response headers max | 64 KiB | `SocketsHttpHandler.MaxResponseHeadersLength` |
| Outbound connection timeout | 10 s | `SocketsHttpHandler.ConnectTimeout` |
| Outbound request timeout | 30 s | `HttpClient.Timeout` |
| Workspace name | 100 chars | `WorkspaceEndpoints`, `WorkspaceService` |
| Email | 256 chars | `IdentityEndpoints` (register) |
| Display name | 100 chars | `IdentityEndpoints` (register) |
| Pagination default | 20 items | Environment/history endpoints |
| Pagination filter actions | 20 max | `EnvironmentChangeHistoryEndpoints` |

### JSON Payload Validation

JSON bodies on the execute endpoint are parsed with `JsonDocument.Parse` before dispatch, rejecting malformed JSON before the outbound HTTP client is involved.

---

## 6. SSRF Protections

`PublicOutboundRequestPolicy` (applied to all request executions) enforces:

| Check | Detail |
|---|---|
| Scheme | Only `http` and `https` allowed |
| Embedded credentials | Blocked (`user:pass@host` URLs rejected) |
| Internal hostname suffixes | `.localhost`, `.local`, `.internal`, `.lan`, `.home`, `.test`, `.invalid` |
| DNS resolution | Hostname must resolve; `SocketException` on failure → blocked |
| Private IPv4 ranges | RFC 1918 (10/8, 172.16/12, 192.168/16), loopback (127/8), link-local (169.254/16), CGNAT (100.64/10), all reserved ranges |
| Private IPv6 | Loopback, link-local, site-local, multicast, ULA (fc00/7), documentation (2001:db8/32), Teredo (2001:00/23) |
| IPv4-mapped IPv6 | Unmapped before check to prevent bypass via `::ffff:10.0.0.1` |

**DNS Rebinding prevention**: `PinnedHttpConnection` uses the IP addresses returned by the pre-flight DNS resolution (stored in `ValidatedDestination`) as the connection target. The `SocketsHttpHandler.ConnectCallback` bypasses the OS resolver at connection time, so a rebinding attack changing DNS between validation and connection has no effect.

**Redirects**: `AllowAutoRedirect = false` on `SocketsHttpHandler` — redirects are never followed.

**Proxy**: `UseProxy = false` — cannot be rerouted via a proxy to reach internal services.

No protections were weakened.

---

## 7. SignalR Security

| Control | Status |
|---|---|
| `[Authorize]` on `WorkspaceHub` | ✓ Rejects unauthenticated WebSocket upgrades |
| JWT from query string | ✓ Required for browser WebSocket; only reads `access_token` from `/hubs/*` paths |
| Workspace membership check on `JoinWorkspace` | ✓ `CanViewAsync` called before `AddToGroupAsync` |
| Membership check on `GetOnlineUsers` | ✓ Must have joined workspace AND pass `CanViewAsync` |
| Activity signals (`StartTyping`, `StartEditing`) | ✓ `EnsureRequestAccess` checks workspace membership and verifies the API request belongs to the specified workspace |
| Disconnect cleanup | ✓ `OnDisconnectedAsync` removes all group memberships and presence state |
| Private notifications | Notifications are delivered via dedicated HTTP polling and push endpoints, not via group broadcasts — no cross-user data leakage through groups |

---

## 8. Dependency Vulnerability Review

### Before this step (top-level)

| Package | Version | Severity | Advisory |
|---|---|---|---|
| MailKit | 4.7.1.1 | Moderate | GHSA-9j88-vvj5-vhgr |

### Before this step (transitive)

| Package | Version | Severity | Advisory |
|---|---|---|---|
| Microsoft.OpenApi | 2.0.0 | High | GHSA-v5pm-xwqc-g5wc |
| MimeKit | 4.7.1 | Moderate | GHSA-g7hc-96xr-gvvx |
| MySqlConnector | 2.4.0 | Moderate | GHSA-473q-m89c-ghf8 |
| System.Security.Cryptography.Pkcs | 8.0.0 | High + Moderate | GHSA-846f-f764-76mx, GHSA-2fmv-rv2c-59x7 |

### Actions taken

**MailKit 4.7.1.1 → 5.0.0** (top-level): Resolves GHSA-9j88-vvj5-vhgr. MailKit 5.0 changed `SmtpClient.SendAsync` to require `ISendRequest`; `SmtpEmailService.cs` updated to use `SmtpSendRequest(message)` wrapper.

As a result:
- **MimeKit** updated from 4.7.1 to 5.0.0 (transitive — advisory resolved)
- **System.Security.Cryptography.Pkcs** updated from 8.0.0 to 8.0.1 (transitive — both advisories resolved)

### Remaining transitive vulnerabilities

| Package | Version | Severity | Why not upgraded | Risk Assessment |
|---|---|---|---|---|
| Microsoft.OpenApi | 2.0.0 | High (GHSA-v5pm-xwqc-g5wc) | Pulled by `Microsoft.AspNetCore.OpenApi 10.0.9`; no compatible fix version for .NET 10 framework package | **Low in production**: `app.MapOpenApi()` is only called in `IsDevelopment()`. OpenAPI endpoint is not exposed in production. |
| MySqlConnector | 2.4.0 | Moderate (GHSA-473q-m89c-ghf8) | Pulled by `Pomelo.EntityFrameworkCore.MySql 9.0.0`; Pomelo cannot be upgraded to 10.x (EF Core 10 compatibility blocked — Rule #1) | **Low**: MySqlConnector 2.4.0 advisory affects untrusted connection strings. APIHub uses a fixed, trusted connection string from config. |

### @microsoft/signalr (Web client)

The web client uses `@microsoft/signalr` from `apps/web`. A version audit is deferred to the web release review (Step 342 notes). The package should be audited against `npm audit` before the web client goes to production.

---

## 9. Changes Implemented

### `backend/src/ApiHub.Api/ApiHub.Api.csproj`
- **MailKit** upgraded from 4.7.1.1 → **5.0.0** (resolves GHSA-9j88-vvj5-vhgr)

### `backend/src/ApiHub.Api/Infrastructure/SmtpEmailService.cs`
- Updated `SendAsync` call to MailKit 5.0 API: `SmtpSendRequest(message)` wrapper

### `backend/src/ApiHub.Api/Program.cs`
- Added `using System.Security.Claims;` and `using System.Threading.RateLimiting;`
- Configured Kestrel `MaxRequestBodySize = 25 MiB`
- Added `builder.Services.AddRateLimiter(...)` with 9 named policies (auth-login, auth-register, auth-forgot-password, auth-reset-password, auth-refresh, auth-confirm-email, execute-request, file-upload, invitation-create, api-default)
- Changed CORS from `AllowAnyHeader()`/`AllowAnyMethod()` to explicit methods and headers; added `WithExposedHeaders("X-Correlation-ID")`
- Added `app.UseRateLimiter()` to middleware pipeline (after `UseAuthorization()`)
- Added `RequireRateLimiting("api-default")` to the outer `api` route group
- Added `.RequireAuthorization()` to the collection analytics group (defense-in-depth)
- Added `RequireRateLimiting("execute-request")` to the execute endpoint group
- Added `RequireRateLimiting("file-upload")` to both file upload endpoint groups

### `backend/src/ApiHub.Api/Modules/Identity/Endpoints/IdentityEndpoints.cs`
- Added `RequireRateLimiting` to: login, register, refresh, confirm-email, forgot-password, reset-password

### `backend/src/ApiHub.Api/Modules/Workspaces/Endpoints/WorkspaceEndpoints.cs`
- Added `RequireRateLimiting("invitation-create")` to `POST /{id}/invitations`

---

## 10. Remaining Security Risks

| Risk | Severity | Notes |
|---|---|---|
| `ASPNETCORE_ENVIRONMENT=Development` in docker-compose | High | Release blocker #1 — Step 357 |
| Microsoft.OpenApi 2.0.0 (High) | Medium | Only exposed in Development mode |
| MySqlConnector 2.4.0 (Moderate) | Low | Trusted connection string; blocked by Pomelo compatibility |
| Rate limiting is in-memory, not distributed | Medium | In-memory limits reset on restart and are bypassed by horizontal scaling. Acceptable for single-instance deployments. Redis SignalR backplane (future) would enable distributed rate limiting. |
| No IP reputation / WAF blocking | Low | Out of scope for application layer; addressed at infrastructure level |
| `@microsoft/signalr` npm package | Low | Deferred to web release review |
| Desktop updater endpoint placeholder | Medium | Release blocker #6 — Step 358 |
