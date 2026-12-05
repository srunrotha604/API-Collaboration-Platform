# Data Protection & Sensitive Data Security

> Step 350 — Pre-Deployment Readiness  
> Last updated: 2026-12-05

---

## 1. Sensitive Data Inventory

| Category | Item | Storage / Location | Classification |
|---|---|---|---|
| Credentials | Password hashes | MySQL — `AspNetUsers.PasswordHash` | High — PBKDF2 via ASP.NET Core Identity |
| Credentials | Refresh token hashes | MySQL — `RefreshTokens.TokenHash` | High — SHA-256 of a 64-byte random token |
| Credentials | Invitation token hashes | MySQL — `WorkspaceInvitations.TokenHash` | High — SHA-256 of a 64-byte random token |
| Credentials | JWT signing key | Env var `Jwt__Key` / `appsettings.Local.json` | Critical — must be ≥ 32 bytes, random |
| Application data | Environment secret variable values | MySQL — encrypted via ASP.NET Data Protection | High — AES-256-CBC + HMACSHA256 |
| Credentials | SMTP password | Env var `Email__Password` / `appsettings.Local.json` | High |
| Credentials | Database password | Env var `MYSQL_PASSWORD` / connection string | High |
| Credentials | Redis password | Env var `REDIS_PASSWORD` / connection string | High |
| Application data | API request headers and bodies | MySQL — JSON columns on `ApiRequests` | Medium — may contain API keys, auth tokens |
| Application data | Request history response headers | MySQL — `RequestHistories.ResponseHeadersJson` | Medium — sensitive headers stripped at save |
| Application data | Uploaded files | Docker volume `apihub_request_files` | Medium — may contain user credentials or PII |
| Infrastructure | ASP.NET Data Protection keys | Docker volume `apihub_dataprotection` | Critical — losing this volume makes all encrypted secrets unreadable |
| PII | User email, display name | MySQL — `AspNetUsers` | Medium — GDPR-relevant |

---

## 2. Encryption at Rest

### Environment secret variables

Secret values are encrypted before being written to MySQL and decrypted only when needed for request execution. No plaintext secret is ever returned to the browser.

**Implementation:**
- Encrypted on write: `EnvironmentVariableService.ProtectValue()` calls `IDataProtector.Protect()`
- Decrypted for execution only: `VariableResolutionService` and `EnvironmentResolutionContext` call `IDataProtector.Unprotect()` just-in-time
- API list/get responses: `MapToResponse()` returns `Value = null` and `HasValue = true` for secrets — the ciphertext is never sent to the client
- Resolution preview: `EnvironmentResolutionPreviewService` returns `ResolvedValue = null` for any input containing a secret variable
- Export: `EnvironmentImportExportService` only decrypts when `includeSecretValues = true` (admin-triggered export)

**Algorithm:** ASP.NET Data Protection — AES-256-CBC + HMACSHA256 (authenticated encryption). Nonces are generated per-operation by the framework.

**Purpose string:** `"ApiHub.EnvironmentVariables.v1"` — consistent across all services that protect/unprotect secrets.

### Password hashing

ASP.NET Core Identity uses PBKDF2-SHA512 with a 128-bit random salt and 310,000 iterations (Identity v3 format). Hashes are stored in `AspNetUsers.PasswordHash`.

### Token hashing

Both refresh tokens and invitation tokens use SHA-256 of a 64-byte CSPRNG value. Only the hash is stored in the database; the raw token is transmitted once and never stored.

### Other data at rest

No other application data is encrypted at rest. API request bodies, headers, and history entries are stored as plaintext in MySQL. Encrypting these would require significant changes and is deferred post-launch.

---

## 3. ASP.NET Core Data Protection

### Key storage

Keys are persisted to the filesystem via `PersistKeysToFileSystem`. In Docker, this maps to the `apihub_dataprotection` named volume mounted at `/app/data-protection-keys`.

```
Program.cs:
  builder.Services
      .AddDataProtection()
      .SetApplicationName("ApiHub")
      .PersistKeysToFileSystem(new DirectoryInfo(keysPath));
```

The path is configurable via `DataProtection:KeysPath`. It defaults to `.keys` in the content root (for local `dotnet run`), or `/app/data-protection-keys` in Docker.

### Application isolation

`SetApplicationName("ApiHub")` ensures Data Protection keys are isolated from any other application running on the same host. Keys from one application name cannot be used by another.

### Key rotation

ASP.NET Core auto-rotates keys on a 90-day cycle. Old keys are retained for 2 years (default) so existing ciphertext can still be decrypted.

### Key encryption at rest

**Gap:** The key XML files on the volume are not additionally encrypted (`ProtectKeysWith*` is not configured). This means the Data Protection keys themselves are unencrypted on disk. Access to the volume equals access to all protected environment secrets.

**Risk:** Medium. Mitigated by Docker volume access controls and the fact that the volume resides on the same host as the API. For production, see Section 10 (Remaining Risks).

**Production recommendation:** Encrypt keys with a KMS before public launch:
- Azure: `ProtectKeysWithAzureKeyVault(...)`
- AWS: `ProtectKeysWithAWSKeyManagementService(...)`
- Minimal: `ProtectKeysWithDpapi()` (Windows only) or symmetric key encryption via a custom `IXmlEncryptor`

### Key retention requirements

Losing the `apihub_dataprotection` volume means all environment secrets currently stored in MySQL become permanently unreadable. Volume backup is mandatory before any maintenance that could destroy the volume.

---

## 4. Sensitive Data Logging

Reviewed: Serilog request logging, all service-level `LogWarning` / `LogInformation` / `LogError` calls.

### What is logged

- HTTP request path and status code (Serilog request middleware): `HTTP {RequestMethod} {RequestPath} → {StatusCode}`
- Request body is **not** logged
- Authorization headers are **not** logged
- Redis connection lifecycle events (endpoint only, no credentials)
- Email send confirmation: recipient email address and workspace name (acceptable for audit trail)
- Request history save failure: execution ID only
- File deletion failure: storage key only (no content)

### What is not logged

The following items were checked and are confirmed to never appear in log output:
- Passwords (plaintext or hashed)
- JWT access tokens
- Refresh tokens
- Invitation tokens
- HttpOnly cookie values
- Authorization header values
- Environment secret values
- SMTP password
- Database connection string (not logged even on startup failure)

### EF Core query logging

`Microsoft.EntityFrameworkCore.Database.Command` is set to `Warning` level in `appsettings.json`. This suppresses normal SQL command logs, which can contain parameter values. Only EF Core warnings and errors are emitted.

### Request body logging risk

APIHub proxies user-defined HTTP requests. The outbound request body (which may contain credentials) is **not** logged. Execution failures log only an error code string, never the request body.

---

## 5. Transport Encryption

### Current state (development / Docker)

| Connection | Encryption | Notes |
|---|---|---|
| Browser ↔ API | None (HTTP) | `app.UseHttpsRedirection()` is in the pipeline; no TLS termination configured yet |
| Desktop ↔ API | None (HTTP) | Same — awaits reverse proxy |
| Reverse proxy ↔ API | Unencrypted | Internal Docker bridge — acceptable for single-host |
| API ↔ MySQL | Unencrypted | Docker bridge — acceptable for single-host |
| API ↔ Redis | Unencrypted | Docker bridge — acceptable for single-host; Redis host port bound to `127.0.0.1` |
| API ↔ Gmail SMTP | TLS (STARTTLS port 587) | MailKit with `SecureSocketOptions.StartTls` |

### Production requirements (before public launch)

1. **HTTPS termination:** A reverse proxy (nginx / Caddy / AWS ALB) must terminate TLS for all client traffic. `UseHttpsRedirection()` will redirect HTTP → HTTPS once the proxy is in place.
2. **Internal network:** API ↔ MySQL and API ↔ Redis connections run over Docker bridge networks and do not require TLS as long as they remain on the same host. TLS should be added if these are separated across hosts.
3. **ForwardedHeaders:** `UseForwardedHeaders` is already configured for RFC 1918 networks, so the API will correctly reconstruct the HTTPS scheme from `X-Forwarded-Proto`.

---

## 6. File Storage Security

### Upload controls

- Max file size: 10 MiB per file (enforced in `ApiRequestFileStorageService.UploadAsync`)
- Max multipart total: 20 MiB (enforced in `HttpRequestExecutionService`)
- Global Kestrel limit: 25 MiB per request

### File naming

Files are stored under GUID-derived names (`Guid.NewGuid().ToString("N")`). The original filename is recorded in the database but never used as the on-disk name. This eliminates path traversal via filename injection.

### Path traversal protection

`ApiRequestFileReader.ReadAsync` constructs the full path with `Path.GetFullPath` and verifies the result starts with the configured storage directory before reading:

```csharp
if (!storagePath.StartsWith(
    storageDirectory + Path.DirectorySeparatorChar,
    StringComparison.Ordinal))
{
    throw new InvalidOperationException("Invalid file storage location.");
}
```

`ApiRequestFileStorageService.DeletePhysicalFiles` applies the same check before deleting.

### Storage isolation

Files are stored in a dedicated Docker volume (`apihub_request_files`) mounted at `/app/data/request-files`. They are not served directly by the API (no static file middleware); they are read by `ApiRequestFileReader` only during request execution, and only after workspace membership is verified.

### File access authorization

Files are accessed only through `ApiRequestFileReader`, which is called only by `HttpRequestExecutionService`. That service verifies workspace membership before executing. Direct file download by ID is not supported.

### File deletion

**Fixed in Step 350:** When a request, folder, or collection is deleted, the physical files on the Docker volume are now also deleted.

- `ApiRequestService.DeleteAsync` — loads storage keys, deletes DB record (cascades `ApiRequestFiles` rows), then deletes physical files
- `CollectionFolderService.DeleteAsync` — loads storage keys for all requests in the folder hierarchy, deletes folders, then deletes physical files
- `CollectionService.DeleteAsync` — loads storage keys for all requests in the collection, deletes collection, then deletes physical files

Physical file deletion is best-effort: failures are logged at Warning level and do not abort the delete operation. Orphaned files should be audited periodically against the `ApiRequestFiles` table.

### Sensitive content in files

Uploaded files may contain credentials, PII, or other sensitive data provided by users. APIHub does not inspect or redact file content. Access control relies entirely on workspace membership checks.

---

## 7. Retention and Deletion

| Data | Retention | Deletion trigger |
|---|---|---|
| Request execution history | 90 days (configurable via `RequestHistory:RetentionDays`) | `RequestHistoryCleanupService` runs at startup and then daily; individual entries deletable via API |
| Environment change history | 180 days (configurable via `EnvironmentHistory:RetentionDays`) | `EnvironmentChangeHistoryCleanupService`; on-demand cleanup endpoint |
| Uploaded files | Until the parent request is deleted | Physical deletion on request / folder / collection delete (Step 350 fix) |
| Refresh tokens | 7 days from creation | `RefreshTokenService` family rotation; expired tokens remain until a future cleanup pass |
| Workspace invitations | 7 days from creation | No automatic cleanup; expired invitations are simply rejected on accept |
| Data Protection keys | ~2 years (default ASP.NET Core retention) | Framework-managed |

**Known limitation:** Refresh tokens and expired invitations are not proactively pruned by a background job. The table will grow until a manual or future automated cleanup is added.

---

## 8. Secret Rotation Procedures

### JWT signing key

**Impact:** Rotating the key immediately invalidates all currently-issued access tokens (15-minute lifetime). Users are signed out at their next API call but can re-authenticate.

**Procedure:**
1. Generate a new random key (≥ 32 bytes): `openssl rand -base64 48`
2. Update `Jwt__Key` in the production environment
3. Restart the API container
4. Optionally revoke all refresh tokens in the database to force re-login

### ASP.NET Data Protection keys

**Impact:** Rotating Data Protection keys does **not** immediately break existing encrypted data. ASP.NET Core retains old keys for decryption. However, if the volume containing old keys is lost, all encrypted environment secrets become unreadable.

**Procedure:**
1. ASP.NET Core auto-rotates every 90 days. No manual intervention is needed.
2. For forced rotation: delete the key XML files in `/app/data-protection-keys`. New keys are generated on the next request; existing encrypted values become permanently unreadable.
3. If a compromised key is suspected, follow the same procedure and re-enter all secret variable values.

### Environment encryption key

The environment encryption key is the Data Protection key. See above.

### Database credentials

**Impact:** No session impact. The API reconnects using the new credentials on the next connection pool replenishment.

**Procedure:**
1. Update the MySQL user password
2. Update `MYSQL_PASSWORD` in the production environment and `ConnectionStrings__DefaultConnection`
3. Restart the API container to drain the existing connection pool immediately

### Redis password

**Impact:** Existing connections are dropped; the API and Redis are briefly disconnected.

**Procedure:**
1. Update `requirepass` in Redis configuration
2. Update `REDIS_PASSWORD` in the production environment and `ConnectionStrings__Redis`
3. Restart both Redis and the API container

### SMTP credentials (Gmail App Password)

**Impact:** No session impact.

**Procedure:**
1. Revoke the old App Password in Google Account settings
2. Generate a new App Password
3. Update `Email__Password` in the production environment
4. Restart the API container

---

## 9. Remaining Risks

| # | Risk | Severity | Notes |
|---|---|---|---|
| 1 | Data Protection keys stored unencrypted on disk | Medium | No `ProtectKeysWith*` configured. Volume access = secret access. Add KMS encryption before public launch. |
| 2 | `ASPNETCORE_ENVIRONMENT: Development` in docker-compose.yml | High | Release blocker #1 (Step 357). Auto-confirms email. Must be set to `Production`. |
| 3 | No TLS on client ↔ API connections | High | Release blocker #5 (Step 360). Reverse proxy + TLS termination required before launch. |
| 4 | API request bodies and headers stored as plaintext in MySQL | Low | By design for query capability. Mitigated by DB-level access controls. |
| 5 | Orphaned files if file deletion fails (best-effort) | Low | Physical file deletion is logged on failure. Add a reconciliation job post-launch. |
| 6 | Refresh tokens and expired invitations not pruned automatically | Low | Table growth. Add a background cleanup job post-launch. |
| 7 | No encryption for API ↔ MySQL or API ↔ Redis in production if separated | Medium | Only relevant if services are split across hosts. Single-host Docker deployment is current target. |

---

## 10. Changes Implemented in Step 350

| File | Change |
|---|---|
| `Modules/Collections/Services/ApiRequestFileStorageService.cs` | Added `ILogger` parameter; added `GetStorageKeysForRequestsAsync` and `DeletePhysicalFiles` methods |
| `Modules/Collections/Services/ApiRequestService.cs` | Injected `ApiRequestFileStorageService`; `DeleteAsync` now collects storage keys before DB delete and removes physical files after |
| `Modules/Collections/Services/CollectionFolderService.cs` | Injected `ApiRequestFileStorageService`; `DeleteAsync` now collects storage keys for all requests in the folder hierarchy and removes physical files after |
| `Modules/Collections/Services/CollectionService.cs` | Injected `ApiRequestFileStorageService`; `DeleteAsync` now collects storage keys for all requests in the collection and removes physical files after |
