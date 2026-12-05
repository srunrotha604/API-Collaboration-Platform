# Background Jobs & Email

> Step 354 — Pre-Deployment Readiness  
> Last updated: 2026-12-05

---

## 1. Background Jobs Inventory

Three `BackgroundService` implementations run inside the API process. All use `IServiceScopeFactory` to create short-lived DI scopes, which is the correct pattern for background workers that need scoped services (EF Core `DbContext`).

| Service | File | Interval | Retention / Purpose |
|---|---|---|---|
| `RequestHistoryCleanupService` | `Modules/Collections/Services/` | 24 h | Deletes `RequestHistories` rows older than `RequestHistory:RetentionDays` (default 90 days) |
| `EnvironmentChangeHistoryBackgroundService` | `Modules/Environments/Services/` | 24 h | Calls `EnvironmentChangeHistoryCleanupService.CleanupAsync()` — deletes `EnvironmentChangeLogs` rows older than `EnvironmentHistory:RetentionDays` (default 180 days) |
| `RefreshTokenCleanupService` | `Modules/Identity/Services/` | 24 h | Deletes expired refresh tokens from `RefreshTokens` to prevent unbounded table growth |

**Scheduling model:** All three services run a `while (!stoppingToken.IsCancellationRequested)` loop with `Task.Delay(24h, stoppingToken)` at the end of each iteration. This means:
- First run on API startup.
- Subsequent runs approximately every 24 hours.
- Run time varies by a few seconds based on startup timing — no fixed clock alignment.
- If a run takes longer than 24 hours (unexpected), the next run starts immediately.

**No external scheduler** (cron, Quartz.NET, Hangfire) is used. All background work is in-process. This is sufficient for a single-instance deployment.

---

## 2. Background Job Details

### 2.1 Request History Cleanup

```
File:      Modules/Collections/Services/RequestHistoryCleanupService.cs
Trigger:   AddHostedService<RequestHistoryCleanupService>() in Program.cs
Config:    RequestHistory:RetentionDays (appsettings.json default: 90)
```

**Behaviour:**
- Reads retention from configuration once at startup.
- If `RetentionDays < 1`, logs a warning and exits permanently — the loop never starts.
- Each run deletes all rows in `RequestHistories` where `StartedAt < (UtcNow - retentionDays)`.
- Uses `ExecuteDeleteAsync` (single SQL DELETE) — no entity tracking overhead.
- `OperationCanceledException` on shutdown is caught and breaks the loop cleanly.
- Other exceptions are logged and the loop continues.

**Failure safety:** A failed run is logged at Error level. The next run tries again 24 hours later. A transient DB outage causes a logged error but does not crash the API.

### 2.2 Environment Change History Cleanup

```
File:      Modules/Environments/Services/EnvironmentChangeHistoryBackgroundService.cs
           Modules/Environments/Services/EnvironmentChangeHistoryCleanupService.cs
Trigger:   AddHostedService<EnvironmentChangeHistoryBackgroundService>() in Program.cs
Config:    EnvironmentHistory:RetentionDays (appsettings.json default: 180)
```

**Previous gap (fixed):** `EnvironmentChangeHistoryCleanupService` was registered as a scoped service (`AddScoped`) and had a `CleanupAsync()` method but no scheduler. It was never called automatically. `EnvironmentChangeHistoryBackgroundService` was added to close this gap.

**Behaviour:**
- `EnvironmentChangeHistoryBackgroundService` creates a DI scope, resolves `EnvironmentChangeHistoryCleanupService`, and calls `CleanupAsync()`.
- If `RetentionDays < 1`, the cleanup service throws `InvalidOperationException` — the background service logs it at Error and continues.

### 2.3 Refresh Token Cleanup

```
File:      Modules/Identity/Services/RefreshTokenCleanupService.cs
Trigger:   AddHostedService<RefreshTokenCleanupService>() in Program.cs
```

**Previous gap (fixed):** No background job existed to remove expired or revoked refresh tokens. The `RefreshTokens` table would grow without bound.

**Behaviour:**
- Deletes `RefreshTokens` rows where `ExpiresAt < UtcNow`.
- Revoked tokens that have not yet expired are kept until their natural expiry (7 days maximum) — this is intentional so the token-family revocation chain can still be audited for the token's natural lifetime.

---

## 3. What Is NOT a Background Job

| Operation | How it runs |
|---|---|
| Workspace invitation expiry | Not cleaned up. Expired invitations remain in the DB; they are filtered out at query time (`x.ExpiresAt > DateTime.UtcNow`). **No background job removes them.** This is acceptable for now — expired rows are soft-inert. |
| Workspace notifications | No retention cleanup. Notifications accumulate indefinitely. Should add retention before heavy use. |
| Workspace activity log | No retention cleanup. `WorkspaceActivityService` is an in-memory singleton; logs are lost on restart. No DB table involved. |
| File attachment orphan detection | Deleted collections/folders/requests now also delete their physical files synchronously (Step 350 fix). No background orphan sweep needed. |

---

## 4. Configuration Reference

| Key | File | Default | Notes |
|---|---|---|---|
| `RequestHistory:RetentionDays` | `appsettings.json` | `90` | 0 or negative disables cleanup |
| `EnvironmentHistory:RetentionDays` | `appsettings.json` | `180` | 0 or negative causes logged error on each cycle |

No configuration is needed for `RefreshTokenCleanupService` — all expired tokens (past their 7-day expiry) are always eligible for deletion.

---

## 5. Email Delivery

### 5.1 Provider and Configuration

All email is sent via Gmail SMTP using MailKit 5.0.0.

| Setting | Config key | Default |
|---|---|---|
| SMTP host | `Email:SmtpHost` | `smtp.gmail.com` |
| SMTP port | `Email:SmtpPort` | `587` |
| Transport | `Email:UseStartTls` | `true` (STARTTLS) |
| Sender address | `Email:SenderAddress` | _(empty — required)_ |
| Sender display name | `Email:SenderDisplayName` | `APIHub` |
| Username | `Email:Username` | _(empty — required)_ |
| Password | `Email:Password` | _(empty — required)_ |
| Web app base URL | `Email:WebAppBaseUrl` | `http://localhost:3000` |

**`IsConfigured` guard:** `EmailSettings.IsConfigured` is `true` only when both `SenderAddress` and `Password` are non-empty. All `SmtpEmailService` methods check this guard on entry — when email is not configured they log a Warning and return without throwing. This allows the API to run without email (dev, CI) while producing visible log entries so misconfiguration is not silent.

**Gmail App Passwords:** The password must be a Gmail App Password (not the account password). The service strips spaces before authenticating (`Password.Replace(" ", "")`).

**Production sender address:** `Email:WebAppBaseUrl` must be set to the production HTTPS URL before launch. In `docker-compose.yml`, pass it via `Email__WebAppBaseUrl` or the `Email__*` double-underscore env vars. Never set it in `appsettings.json` or `appsettings.Development.json`.

### 5.2 Email Types

| Email | Trigger | Sent in production | HTML template |
|---|---|---|---|
| **Email confirmation** | `POST /auth/register` | ✅ Yes (Step 354) | Yes |
| **Password reset** | `POST /auth/forgot-password` | ✅ Yes (Step 354) | Yes |
| **Workspace invitation** | `POST .../invitations` | ✅ Yes | Yes |

**Previous gaps (fixed):**
1. **Email confirmation** was never sent in production. `IsDevelopment()` auto-confirmed new users; production users could not confirm their email and therefore could never log in (`RequireConfirmedEmail = true`). Fixed: in production, `SmtpEmailService.SendEmailConfirmationAsync()` is called after user creation.
2. **Password reset email** had a `// TODO` comment. The forgot-password endpoint returned a success response in production but sent nothing. Fixed: `SmtpEmailService.SendPasswordResetAsync()` is now called.

### 5.3 Email Template Links

| Email | Link pattern | Token lifetime |
|---|---|---|
| Confirmation | `{WebAppBaseUrl}/confirm-email?email=…&token=…` | ASP.NET Identity default (~1 day) |
| Password reset | `{WebAppBaseUrl}/reset-password?email=…&token=…` | ASP.NET Identity default (~1 hour) |
| Invitation | `{WebAppBaseUrl}/accept-invitation?token=…` | 7 days (enforced in DB) |

ASP.NET Identity token lifetimes for confirmation and reset are set in `DataProtectionTokenProviderOptions`. The default is 1 day for confirmation and 1 hour for password reset. These can be changed in `Program.cs` via:

```csharp
builder.Services.Configure<DataProtectionTokenProviderOptions>(opts => {
    opts.TokenLifespan = TimeSpan.FromHours(24);
});
```

---

## 6. Email Reliability

### 6.1 Retry Strategy

`SmtpEmailService.SendWithRetryAsync()` implements a single retry with a 2-second delay:

- Attempt 1 — sends via SMTP.
- On failure (not `OperationCanceledException`): logs a Warning, waits 2 seconds.
- Attempt 2 — retries.
- On second failure: propagates the exception to the caller.

This handles transient SMTP connection failures (network hiccup, Gmail rate-limit, DNS timeout) without excessive delay. It does not implement exponential back-off or dead-letter queuing — if two attempts fail, the email is lost.

### 6.2 Caller-Side Failure Handling

| Caller | On email failure |
|---|---|
| `WorkspaceInvitationService.InviteAsync` | Logs Error; invitation record is already created in DB. The inviter can re-send manually. |
| `IdentityEndpoints` — register | Logs Error; user account is already created. The user can request a new confirmation (no endpoint for this yet — see known limitations). |
| `IdentityEndpoints` — forgot-password | Logs Error; always returns the same public response (`"If the account exists…"`). |

**Idempotency:** No duplicate-send guard exists beyond the pending invitation check in `WorkspaceInvitationService`. The confirmation and reset emails use tokens generated once per request; the endpoint itself is idempotent only if the caller re-calls it, which causes a new token to be generated. There is no "resend confirmation email" endpoint.

### 6.3 Credential Storage

| Environment | Location |
|---|---|
| Local dev | `backend/src/ApiHub.Api/appsettings.Local.json` (gitignored) |
| Docker Compose | `.env` → `Email__SenderAddress`, `Email__Username`, `Email__Password`, `Email__WebAppBaseUrl` |
| Production | Environment variables injected at deploy time — never in source code |

`appsettings.json` and `appsettings.Development.json` are committed. They must have empty strings for all email credential fields. No credentials go there.

---

## 7. Known Limitations and Remaining Issues

| # | Issue | Severity | Notes |
|---|---|---|---|
| 1 | No "resend confirmation email" endpoint | Medium | A user whose confirmation email was lost or expired has no self-service way to re-confirm. Required before launch. |
| 2 | Invitation cleanup has no background job | Low | Expired invitations are soft-inert (rejected at acceptance time) but accumulate in the DB. Acceptable short-term. |
| 3 | Workspace notification retention | Low | Notifications accumulate indefinitely. No cleanup job. |
| 4 | No email queue / dead-letter store | Low | A failed send after 2 retries is silently lost. Acceptable for a v1 launch; consider a durable outbox pattern post-launch. |
| 5 | Background jobs run on API startup, not at a fixed clock time | Informational | A restart shifts the cleanup window. Not a correctness issue. |
| 6 | `EnvironmentHistory:RetentionDays < 1` causes logged Error per cycle | Low | The guard in `EnvironmentChangeHistoryCleanupService` throws `InvalidOperationException` instead of returning gracefully. |
| 7 | NuGet vulnerabilities: `Microsoft.OpenApi` 2.0.0 (high), `MySqlConnector` 2.4.0 (moderate) | Medium | Pre-existing; documented in Step 349. These are transitive — upgrade paths blocked by EF Core 9.x / Pomelo pinning constraint. |

---

## 8. Build Status

Build verified clean after all changes in this step:

```
Build succeeded.
0 Error(s)
2 Warning(s) — pre-existing NuGet vulnerability warnings (unrelated to this step)
```

Files changed:
- `Infrastructure/IEmailService.cs` — added `SendEmailConfirmationAsync`, `SendPasswordResetAsync`
- `Infrastructure/SmtpEmailService.cs` — implemented both methods; refactored SMTP into `SendWithRetryAsync` (1 retry, 2 s delay); added HTML templates for confirmation and reset
- `Modules/Identity/Endpoints/IdentityEndpoints.cs` — wired email confirmation send on register (production only); wired password reset email send on forgot-password (production only); removed `// TODO` comment
- `Modules/Identity/Services/RefreshTokenCleanupService.cs` — new `BackgroundService` for expired refresh token cleanup
- `Modules/Environments/Services/EnvironmentChangeHistoryBackgroundService.cs` — new `BackgroundService` wrapper for the existing scoped cleanup service
- `Program.cs` — registered `EnvironmentChangeHistoryBackgroundService` and `RefreshTokenCleanupService` as hosted services
