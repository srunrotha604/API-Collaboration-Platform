# APIHub Backend — Production Readiness

> Step 345 — Pre-Deployment Readiness  
> Date: 2026-12-05  
> Status: Complete

---

## Summary of changes

| File | Change |
|---|---|
| `Program.cs` | Startup config guard, ForwardedHeaders middleware, Serilog health-check filter, explicit shutdown timeout |
| `HealthChecks/DatabaseHealthCheck.cs` | Log exception internally; return generic message to callers |
| `HealthChecks/RedisHealthCheck.cs` | Log exception internally; return generic message to callers |

---

## 1. Exception Handling

**Status: ✅ Already correct — no changes required.**

`app.UseExceptionHandler()` is configured early in the middleware pipeline. Combined with `builder.Services.AddProblemDetails()`, all unhandled exceptions produce a consistent `application/problem+json` response:

```json
{
  "type": "https://tools.ietf.org/html/rfc9110#section-15.6.1",
  "title": "An error occurred while processing your request.",
  "status": 500
}
```

**Production behavior:** The exception handler never includes stack traces or exception details in responses when `ASPNETCORE_ENVIRONMENT` is `Production`. Internal details are written to Serilog logs only, keyed by `CorrelationId`.

**Correlation IDs:** `CorrelationIdMiddleware` attaches `X-Correlation-ID` to every request and response. The Serilog request log message template includes `[{CorrelationId}]`, so every error log entry can be traced to its HTTP request.

**Expected application errors** map to appropriate HTTP status codes:
- `KeyNotFoundException` → 404 (returned directly from service layer)
- `UnauthorizedAccessException` → 403 (`Results.Forbid()`)
- `InvalidOperationException` → 409 (`Results.Conflict()`)
- Identity errors → 400 / 422 (`Results.ValidationProblem()`)

---

## 2. Logging and Sensitive Data Redaction

**Status: ✅ Correct — one enhancement added.**

### Structured logging

Serilog is configured via `appsettings.json` and environment-specific overrides:

| Environment | Level | Format | Destination |
|---|---|---|---|
| Development | Debug | Plain text | Console + rolling file |
| Production | Warning (framework) / Information (ApiHub.*) | JSON | Console only |

Production emits structured JSON on stdout, consumed by the container's logging driver.

### Request log template

```
"HTTP {RequestMethod} {RequestPath} → {StatusCode} ({Elapsed:0.0}ms) [{CorrelationId}]"
```

`{RequestPath}` logs only the **path** (e.g. `/hubs/workspaces`) — not the full URL with query string. The SignalR JWT (`?access_token=<token>`) does **not** appear in request logs.

### Sensitive data never logged

- Passwords: Identity/ASP.NET Core never surfaces them after binding
- JWT access tokens: not in the log template; not logged by any service
- Refresh tokens: `RefreshTokenService` stores only the SHA-256 hash
- Secret environment variable values: `EnvironmentSecretService` masks them before any service layer returns them

### Health-check log suppression (new)

Health-check probes hitting `/health/live` and `/health/ready` are now logged at `Debug` level instead of `Information`. In production, where the minimum level is `Warning`, they produce no log entries. This prevents monitoring tools from flooding structured logs with routine probe traffic.

---

## 3. Health Endpoints

**Status: ✅ Correct — exception leakage fixed.**

### Endpoints

| Endpoint | Tags | Purpose |
|---|---|---|
| `GET /health/live` | `live` | Is the process running? Used by Docker restart policy |
| `GET /health/ready` | `ready` | Can it serve traffic? Checks MySQL + Redis |

### Response format

```json
{
  "status": "Healthy",
  "checks": [
    { "name": "mysql", "status": "Healthy", "message": null },
    { "name": "redis", "status": "Healthy", "message": null }
  ],
  "duration": 12.5
}
```

### Exception message redaction (fix applied)

Previously, `DatabaseHealthCheck` and `RedisHealthCheck` returned `ex.Message` directly in `HealthCheckResult.Unhealthy(ex.Message)`. This could expose connection string fragments, server hostnames, or port numbers to anyone who can reach the health endpoint.

**After fix:** Unhealthy responses return generic messages (`"Database is unreachable."` / `"Redis is unreachable."`). The exception is logged internally at `Error` level with full detail.

```json
{ "name": "mysql", "status": "Unhealthy", "message": "Database is unreachable." }
```

### Access control

Health endpoints are publicly accessible (no auth required). This is correct — load balancers and container orchestrators call them without credentials. The generic error messages introduced above ensure no internal infrastructure details leak.

---

## 4. Reverse-Proxy Compatibility

**Status: ✅ Fixed — ForwardedHeaders middleware added.**

The API runs behind a reverse proxy (nginx/Caddy) that terminates TLS. Without `UseForwardedHeaders`, the API would:
- See scheme as `http` (not `https`) — causing incorrect HTTPS redirects
- See the proxy's IP as `RemoteIpAddress` instead of the real client IP
- Generate incorrect redirect URLs

### Configuration added (`Program.cs`)

```csharp
var forwardedOptions = new ForwardedHeadersOptions
{
    ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
};
forwardedOptions.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("10.0.0.0/8"));
forwardedOptions.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("172.16.0.0/12"));
forwardedOptions.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("192.168.0.0/16"));
app.UseForwardedHeaders(forwardedOptions);
```

**Placement:** `UseForwardedHeaders` runs first in the pipeline — before `UseExceptionHandler`, before `UseHttpsRedirection`. This ensures the scheme and client IP are correct for all subsequent middleware.

**Trusted network scope:** Only proxies in RFC 1918 private address space can inject `X-Forwarded-For` / `X-Forwarded-Proto`. Arbitrary internet clients cannot spoof these headers. Docker Compose's default bridge networks use `172.17.0.0/16`; overlay networks use `10.0.0.0/8`. Both are covered.

**Remaining requirement:** The reverse proxy must be configured to send `X-Forwarded-For` and `X-Forwarded-Proto`. Most nginx and Caddy configurations do this by default.

---

## 5. Cancellation and Graceful Shutdown

**Status: ✅ Mostly correct — explicit shutdown timeout added; workspace endpoint gap documented.**

### HttpClient (request execution)

`HttpRequestExecutionService` constructs a `HttpClient` per execution with:
- `ConnectTimeout = TimeSpan.FromSeconds(10)` — DNS + TCP connect
- `Timeout = TimeSpan.FromSeconds(30)` — total request timeout
- `cancellationToken` passed through to `SendAsync` and `ReadResponseBodyAsync`
- `OperationCanceledException` caught and re-thrown with correct semantics

### Background service (cleanup)

`RequestHistoryCleanupService` correctly:
- Passes `stoppingToken` to EF Core's `ExecuteDeleteAsync`
- Catches `OperationCanceledException` when `stoppingToken` fires (clean shutdown)
- Catches all other exceptions, logs them, and continues the loop (no silent termination)

### Endpoint cancellation

| Module | CancellationToken propagated |
|---|---|
| Environments | ✅ All endpoints pass CT to service calls |
| Collections | ✅ All endpoints pass CT to service calls |
| Workspace Notifications | ✅ |
| Workspace CRUD + Invitations | ⚠️ CT not yet plumbed through WorkspaceService |
| Identity (Auth) | ⚠️ UserManager async methods are called without CT |

The workspace and identity service methods do not accept `CancellationToken`. Plumbing CT through 15+ service methods is deferred — it is not a safety risk, only an efficiency gap. When clients disconnect during a workspace call, the EF Core query runs to completion before the response is discarded. This is acceptable for initial launch.

### Explicit graceful shutdown timeout (new)

```csharp
builder.Services.Configure<HostOptions>(options =>
{
    options.ShutdownTimeout = TimeSpan.FromSeconds(30);
});
```

ASP.NET Core's default is also 30 seconds, so this is a no-change to behavior. It is now explicit and documented.

---

## 6. Runtime Configuration, CORS, and Swagger

### Startup configuration validation (new)

The API now fails fast at startup if required configuration is missing or uses a placeholder value:

```
Jwt:Key is not configured. Set a secure random key (≥32 chars) via
the Jwt__Key environment variable or appsettings.Local.json.
Never use the placeholder value in production.
```

Validated at startup:
- `Jwt:Key` — must be present and must not start with `CHANGE_THIS`
- `ConnectionStrings:DefaultConnection` — must be present
- `ConnectionStrings:Redis` — must be present

This directly addresses **Release blocker #2** (JWT key placeholder). The API will not start in a misconfigured state.

### OpenAPI / Swagger

OpenAPI is exposed only in Development:

```csharp
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}
```

In Production, `GET /openapi/v1.json` returns 404. No authentication is needed to protect it because it is not registered.

### CORS

Allowed origins are configured via the `AllowedOrigins` array in `appsettings.json` / environment variables:

```json
"AllowedOrigins": [
  "http://localhost:3000",
  "http://localhost:1420",
  "tauri://localhost",
  "https://tauri.localhost"
]
```

**Before production:** Replace with the production web app URL only. The Docker Compose environment already passes `AllowedOrigins__0` and `AllowedOrigins__1`.

**Gap:** Development-only origins (`localhost:3000`, `localhost:1420`, `tauri://localhost`) are in the default `appsettings.json` and will be overridden by the production `AllowedOrigins__*` env vars. This is correct if those env vars are set. If they are not set, the defaults remain — a deployment checklist item for Step 360.

### Production/Development separation

| Behavior | Environment guard |
|---|---|
| Email auto-confirm on register | `env.IsDevelopment()` in `IdentityEndpoints.cs` |
| Forgot-password token returned in response | `environment.IsDevelopment()` in `IdentityEndpoints.cs` |
| OpenAPI endpoint exposed | `app.Environment.IsDevelopment()` in `Program.cs` |
| Debug-level EF Core query logging | `appsettings.Development.json` override |

All environment guards use `IsDevelopment()` / `IWebHostEnvironment`, not string comparison. They behave correctly as long as `ASPNETCORE_ENVIRONMENT` is set to `Production`.

---

## 7. Vulnerable Package Advisories

The build surfaces 12 NuGet vulnerability warnings for transitive dependencies:

| Package | Severity | Advisory |
|---|---|---|
| MailKit 4.7.1.1 | Moderate | GHSA-9j88-vvj5-vhgr |
| MimeKit 4.7.1 | Moderate | GHSA-g7hc-96xr-gvvx |
| Microsoft.OpenApi 2.0.0 | High | GHSA-v5pm-xwqc-g5wc |
| MySqlConnector 2.4.0 | Moderate | GHSA-473q-m89c-ghf8 |
| System.Security.Cryptography.Pkcs 8.0.0 | Moderate + High | GHSA-2fmv-rv2c-59x7, GHSA-846f-f764-76mx |

These are transitive dependencies pulled in by Pomelo, MailKit, and ASP.NET Core OpenApi. Resolution depends on upstream package authors releasing fixed versions. Package upgrades are deferred to Step 349 (API Security Hardening) to avoid breaking the Pomelo/EF Core pinning constraint.

---

## 8. Remaining Risks and Deferred Work

| Item | Priority | Deferred to |
|---|---|---|
| Refresh token in `localStorage` (web) | Critical | Step 348 — Auth Security |
| `ASPNETCORE_ENVIRONMENT: Development` in docker-compose.yml | Critical | Release blocker #1 — Step 357 |
| CancellationToken in WorkspaceService methods | Low | Step 349 |
| CancellationToken in Identity endpoints | Low | Step 349 |
| Production CORS origins configuration | Deployment | Step 360 |
| Vulnerable transitive package upgrades | Medium | Step 349 |
| Reverse proxy configuration (nginx/Caddy) | Required | Step 360 |

---

## Build Result

```
Build succeeded.
0 Error(s)
12 Warning(s) — all NuGet vulnerability advisories (transitive deps)
```

No compiler errors. No application code warnings introduced.
