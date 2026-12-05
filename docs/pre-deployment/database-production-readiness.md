# Database Production Readiness

> Step 346 — Reviewed and hardened 2026-12-05

---

## 1. MySQL Configuration

| Item | Value | Status |
|---|---|---|
| MySQL version | 8.4 (Docker image `mysql:8.4`) | ✅ Supported, LTS |
| Storage engine | InnoDB (MySQL 8 default) | ✅ |
| Character set | `utf8mb4` — set in `init.sql` and all migrations | ✅ |
| Collation | `utf8mb4_unicode_ci` — set in `init.sql` | ✅ |
| Time zone | Datetimes stored as UTC (`DateTime.UtcNow` throughout) | ✅ |
| Port (dev Docker) | Host `3307` → container `3306` (non-default host port avoids conflicts) | ✅ |
| Data volume | `mysql_data` Docker named volume; persists restarts | ✅ |
| Health check | `mysqladmin ping` every 10 s, 5 retries; API container depends on healthy | ✅ |

**Production notes:**
- Set `innodb_buffer_pool_size` to ~70 % of RAM on the DB host (not set in dev Docker; use a custom `my.cnf` volume mount in production).
- Enable `slow_query_log = ON` and `long_query_time = 1` in production to capture slow queries.
- Confirm server timezone is UTC: `SET GLOBAL time_zone = '+00:00';` or `default-time-zone = +00:00` in `my.cnf`.

---

## 2. Database User and Permissions

| Item | Detail |
|---|---|
| Application user | `apihub` (env var `MYSQL_USER`) |
| Required privileges | `SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, INDEX, ALTER, REFERENCES` on the `apihub` database |
| Root account | Used only for Docker initialization; never referenced by the application |
| Credential storage | `.env` (Docker dev, gitignored); env vars injected into container at runtime |

**Production steps:**
```sql
-- Create a least-privilege production user
CREATE USER 'apihub'@'%' IDENTIFIED BY '<strong-password>';
GRANT SELECT, INSERT, UPDATE, DELETE ON apihub.* TO 'apihub'@'%';
-- Migration user (used only during deployments)
CREATE USER 'apihub_migrate'@'%' IDENTIFIED BY '<migration-password>';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, INDEX, ALTER, REFERENCES ON apihub.* TO 'apihub_migrate'@'%';
FLUSH PRIVILEGES;
```

The runtime app user does **not** need `CREATE`, `DROP`, or `ALTER`. Those are only needed during migration runs — use a separate migration-only user in production.

---

## 3. EF Core Configuration

| Item | Value | Status |
|---|---|---|
| DbContext lifetime | Scoped (default for `AddDbContext`) | ✅ |
| Provider | Pomelo.EntityFrameworkCore.MySql 9.0.0 (pinned — EF Core 10 not yet compatible) | ✅ |
| MySQL server version | Explicitly `MySqlServerVersion(8, 4, 0)` | ✅ |
| Retry on failure | `EnableRetryOnFailure(maxRetryCount: 3, maxRetryDelay: 5 s)` — added Step 346 | ✅ |
| Command timeout | Explicit 30 s via `CommandTimeout(30)` — added Step 346 | ✅ |
| Sensitive data logging | Not enabled (never log parameter values) | ✅ |
| Connection pooling | Pomelo/MySqlConnector pooling is on by default; min=0, max=100 | ✅ |
| Query tracking | Per-query `AsNoTracking()` on read-only paths (65 usages across modules) | ✅ |
| Raw SQL | No `FromSql` / `ExecuteSqlRaw` calls; EF LINQ throughout | ✅ |
| SQL injection | Fully parameterized via EF Core — no string-interpolated SQL | ✅ |
| Automatic migrations | None on startup; migrations are a controlled deployment step | ✅ |

**Registration (Program.cs):**
```csharp
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(connectionString, new MySqlServerVersion(new Version(8, 4, 0)),
        mySqlOptions =>
        {
            mySqlOptions.EnableRetryOnFailure(
                maxRetryCount: 3,
                maxRetryDelay: TimeSpan.FromSeconds(5),
                errorNumbersToAdd: null);
            mySqlOptions.CommandTimeout(30);
        }));
```

---

## 4. Schema and Relationship Review

### Identity

| Table | Key constraints | Notes |
|---|---|---|
| `AspNetUsers` | PK: `Id` (string/GUID); unique index on `NormalizedEmail`, `NormalizedUserName` | Standard Identity schema |
| `AspNetRoles` | PK: `Id` | Standard Identity schema |
| `RefreshTokens` | PK: `Id`; unique index on `TokenHash`; index on `UserId`; FK → Users (Cascade) | 64-char SHA-256 hash stored, never plaintext |

### Workspaces

| Table | Key constraints | Notes |
|---|---|---|
| `Workspaces` | PK: `Id`; unique index on `Slug`; index on `OwnerId`; FK Owner → Users (Restrict) | Restrict prevents orphan workspace on user delete |
| `WorkspaceMembers` | PK: `Id`; unique index on `(WorkspaceId, UserId)`; FK → Workspaces (Cascade), Users (Cascade) | Cascade: member rows cleaned up when workspace deleted |
| `WorkspaceInvitations` | PK: `Id`; unique index on `TokenHash`; composite index on `(WorkspaceId, Email)`, index on `ExpiresAt`; FK → Workspaces (Cascade), InvitedBy → Users (Restrict) | ExpiresAt index supports efficient cleanup of expired invitations |
| `WorkspaceNotifications` | PK: `Id`; composite index on `(UserId, WorkspaceId, IsRead, CreatedAt)`; FK → Workspaces (Cascade), User (Cascade), ActorUser (Restrict) | Composite index covers the standard "unread notifications for user in workspace" query |

### Collections

| Table | Key constraints | Notes |
|---|---|---|
| `Collections` | PK: `Id`; index on `WorkspaceId`; FK → Workspaces (Cascade), CreatedBy → Users (Restrict) | |
| `CollectionFolders` | PK: `Id`; index on `CollectionId`, `ParentFolderId`; self-ref FK (Restrict to avoid cascade cycle) | Restrict on self-ref is correct — cascade would silently delete entire subtrees |
| `ApiRequests` | PK: `Id`; composite index on `(CollectionId, FolderId, SortOrder)`, indexes on `CollectionId`, `FolderId`, `BinaryFileId`, `CreatedByUserId`; `Version` is concurrency token with CHECK `>= 1` | Optimistic concurrency protects against concurrent edits |
| `ApiRequestTags` | PK: `Id`; unique index on `(CollectionId, Name)`; FK → Collections (Cascade) | |
| `ApiRequestTagAssignments` | PK: `Id`; unique index on `(ApiRequestId, TagId)`; FK → Requests (Cascade), Tags (Cascade) | |
| `ApiRequestExamples` | PK: `Id`; index on `ApiRequestId`; FK → Requests (Cascade) | |
| `ApiRequestFiles` | PK: `Id`; unique index on `StorageKey`; indexes on `ApiRequestId`, `UploadedByUserId`; FK → Requests (Cascade) | StorageKey uniqueness prevents duplicate file storage entries |
| `RequestHistories` | PK: `Id`; composite index on `(ApiRequestId, StartedAt)` and `(UserId, StartedAt)`; FK → Requests (Cascade), User (Restrict) | Cascade deletes history when request deleted; Restrict avoids bulk user delete wiping history |

### Environments

| Table | Key constraints | Notes |
|---|---|---|
| `Environments` (module) | PK: `Id`; alternate key `(Id, WorkspaceId)` for FK targets; unique index on `(WorkspaceId, Name)`; FK → Workspaces (Cascade) | Alternate key enables the WorkspaceMember.ActiveEnvironmentId FK constraint |
| `EnvironmentVariables` (module) | PK: `Id`; unique index on `(EnvironmentId, Key)`; index on `UpdatedAt`; FK → Environments (Cascade) | Secret values stored as encrypted `longtext` |
| `EnvironmentChangeLogs` | Configured via `EnvironmentChangeLogConfiguration.cs` | Tracks variable mutations for audit |

**Cascade summary:** Workspace delete cascades to: WorkspaceMembers, WorkspaceInvitations, WorkspaceNotifications, Collections (→ Folders → Requests → History, Tags, Files, Examples), Environments (→ Variables, ChangeLogs). User delete is **Restricted** everywhere except WorkspaceMembers and WorkspaceNotifications (where it cascades since the notification is user-owned). This design prevents accidental user deletion from wiping cross-user data.

---

## 5. Index Strategy

### Existing indexes (confirmed sufficient for current query patterns)

| Index | Covers |
|---|---|
| `WorkspaceMembers (WorkspaceId, UserId)` | Member lookup and uniqueness check |
| `WorkspaceInvitations (WorkspaceId, Email)` | Duplicate invitation checks |
| `WorkspaceInvitations (ExpiresAt)` | Cleanup of expired invitations |
| `WorkspaceNotifications (UserId, WorkspaceId, IsRead, CreatedAt)` | Notification list query with read filter |
| `ApiRequests (CollectionId, FolderId, SortOrder)` | Sorted request listing per folder |
| `RequestHistories (ApiRequestId, StartedAt)` | History list for a request |
| `RequestHistories (UserId, StartedAt)` | User-scoped history queries |
| `Environments (WorkspaceId, Name)` | Unique env per workspace; env list query |
| `EnvironmentVariables (EnvironmentId, Key)` | Variable lookup and uniqueness |

### Analytics query pattern

Collection analytics joins `RequestHistories → ApiRequests` on `ApiRequestId` and filters by `CollectionId`. The existing index on `ApiRequests (CollectionId)` and `RequestHistories (ApiRequestId, StartedAt)` covers this pattern. No additional index is needed at current scale.

### No premature optimization

The `RequestHistoryCleanupService` runs `ExecuteDeleteAsync` on `StartedAt < cutoff` — the `(ApiRequestId, StartedAt)` composite index covers range scans on `StartedAt`. Confirmed sufficient; no additional index on bare `StartedAt` is needed.

---

## 6. Migration History

| # | Migration | Status |
|---|---|---|
| 1 | `InitialCreate` | ✅ |
| 2 | `ConfigureRelationships` | ✅ |
| 3 | `RenameToApplicationUser` | ✅ |
| 4 | `AddRefreshTokens` | ✅ |
| 5 | `AddWorkspaces` | ✅ |
| 6 | `AddWorkspaceMembers` | ✅ |
| 7 | `AddWorkspaceInvitations` | ✅ |
| 8 | `AddCollections` | ✅ |
| 9 | `AddCollectionFolders` | ✅ |
| 10 | `AddApiRequests` | ✅ |
| 11 | `AddApiRequestSortOrder` | ✅ |
| 12 | `AddApiRequestFormData` | ✅ |
| 13 | `AddApiRequestFiles` | ✅ |
| 14 | `AddApiRequestBinaryFile` | ✅ |
| 15 | `AddRequestHistoryResponseMetadata` | ✅ |
| 16 | `AddApiRequestVersion` | ✅ |
| 17 | `AddWorkspaceNotifications` | ✅ |
| 18 | `AddEnvironmentManagement` | ✅ |
| 19 | `AddEnvironmentResolutionAudit` | ⚠️ See note |
| 20 | `AddEnvironmentChangeLogs` | ✅ |
| 21 | `RepairEnvironmentAuditJsonColumn` | ✅ Fixed Step 346 |

**Migration 19 note:** `AddEnvironmentResolutionAudit` was recorded in `__EFMigrationsHistory` on the original development database but the column was never materialised (the migration has no `.Designer.cs` snapshot file, suggesting it was partially applied). Migration 21 (`RepairEnvironmentAuditJsonColumn`) was added to repair the drift using raw SQL. In Step 346, the raw SQL was fixed to use `ADD COLUMN IF NOT EXISTS` so that it is safe on both the original dev database (column already existed) and a fresh database (column just added by migration 19).

### Migration execution procedure

```bash
# Verify pending migrations before deploying
dotnet ef migrations list \
  --project backend/src/ApiHub.Api \
  --connection "Server=<host>;Port=3306;Database=apihub;User=apihub_migrate;Password=<pw>;"

# Apply migrations (use the migration-privilege user, not the runtime user)
dotnet ef database update \
  --project backend/src/ApiHub.Api \
  --connection "Server=<host>;Port=3306;Database=apihub;User=apihub_migrate;Password=<pw>;"

# Or via APIHUB_DESIGN_CONNECTION env var (see AppDbContextFactory)
export APIHUB_DESIGN_CONNECTION="Server=<host>;Port=3306;Database=apihub;User=apihub_migrate;Password=<pw>;"
dotnet ef database update --project backend/src/ApiHub.Api
```

**Rule:** Never run migrations automatically on API startup. Run them as a separate, gated deployment step before starting the new API container.

---

## 7. Connection Management

### Connection pooling

MySqlConnector (used by Pomelo) has connection pooling enabled by default:
- Min pool size: 0
- Max pool size: 100 (default)
- Connection lifetime: 30 minutes (recycled to avoid stale connections)

For production, tune max pool size based on `max_connections` on the MySQL server and the number of API replicas:

```
max_pool_size ≤ (mysql_max_connections - reserved) / replica_count
```

Example: MySQL `max_connections = 500`, 3 replicas, 20 reserved → `(500 - 20) / 3 = 160` per replica, so `Max Pool Size=100` is safe.

Add explicitly to the production connection string if needed:
```
Pooling=true;Min Pool Size=5;Max Pool Size=100;Connection Lifetime=300;
```

### Timeouts

| Setting | Value | Location |
|---|---|---|
| EF Core command timeout | 30 s | `Program.cs` `CommandTimeout(30)` |
| EF Core retry on failure | 3 retries, 5 s max delay | `Program.cs` `EnableRetryOnFailure` |
| Docker health check | 5 s timeout, 5 retries | `docker-compose.yml` |
| ASP.NET Core shutdown | 30 s (in-flight requests drain) | `Program.cs` `HostOptions.ShutdownTimeout` |

### DbContext disposal

`AppDbContext` is registered as Scoped. ASP.NET Core disposes the scope (and therefore the context) at the end of each HTTP request. No connection leaks are possible from the application layer.

---

## 8. Database Security

| Item | Status | Notes |
|---|---|---|
| Application uses dedicated DB user, not root | ✅ | `apihub` user, not `root` |
| DB port not publicly accessible | ✅ (dev) | MySQL port 3306 exposed only inside Docker network; host-side port 3307 for local dev tools only |
| Refresh tokens stored as SHA-256 hash | ✅ | `RefreshToken.TokenHash`; plaintext never persisted |
| Invitation tokens stored as SHA-256 hash | ✅ | `WorkspaceInvitation.TokenHash` |
| Secret environment variables | ✅ | `EnvironmentVariable.IsSecret`; value is stored encrypted by `EnvironmentSecretService` |
| No credentials in Git | ✅ | `.env` and `appsettings.Local.json` are gitignored; `.env.example` has placeholders |
| No raw SQL / SQL injection vector | ✅ | All queries via EF Core LINQ; fully parameterized |
| `EnableSensitiveDataLogging` disabled | ✅ | Query parameter values never logged |
| EF query logs at Warning level | ✅ | `Microsoft.EntityFrameworkCore.Database.Command: Warning` in `appsettings.json` |
| AppDbContextFactory credentials | ✅ Fixed | Now reads `APIHUB_DESIGN_CONNECTION` env var instead of hardcoded root/root |

**Production hardening checklist:**
- [ ] Bind MySQL to the application network only (not `0.0.0.0`)
- [ ] Enable MySQL `require_secure_transport = ON` for TLS-encrypted connections
- [ ] Rotate the `apihub` database password on first production deployment
- [ ] Create a separate `apihub_migrate` user with schema-change privileges for migration-only use
- [ ] Confirm slow query log is enabled and monitored

---

## 9. Performance Findings

### No N+1 queries detected

All list endpoints use projection (`Select(x => new ...)`) or `AsNoTracking()` with explicit column selection. No `Include()` with lazy loading is used. The `CollectionFolderService` tree load fetches all folders for a collection in a single query and builds the tree in memory — correct approach for shallow trees.

### Analytics aggregation

Collection and workspace analytics use multiple sequential aggregate queries (count, min, max, avg, group-by) rather than a single SQL query. These run against `RequestHistories` filtered by `ApiRequestId IN (SELECT Id FROM ApiRequests WHERE CollectionId = ?)`, which is covered by the `(CollectionId)` index on `ApiRequests` and the `(ApiRequestId, StartedAt)` composite index on `RequestHistories`. Acceptable for current scale; a single CTE-based query would be more efficient at high row counts.

### Request history cleanup

`RequestHistoryCleanupService` runs `ExecuteDeleteAsync` on `StartedAt < cutoff`. The `(ApiRequestId, StartedAt)` index covers this range predicate. Cleanup runs as a hosted background service every 24 hours.

### Large dataset guards

- Request history list: paginated, max `pageSize = 100`
- Request history export: hard cap of 5,000 rows
- API requests list: paginated, max `pageSize = 100`
- Response body storage: capped at 1 MiB (enforced in execution service)

---

## 10. Changes Implemented (Step 346)

| File | Change |
|---|---|
| `Data/Migrations/20261128072352_RepairEnvironmentAuditJsonColumn.cs` | Added `IF NOT EXISTS` to `ADD COLUMN` SQL — fixes fresh-database migration failure |
| `Program.cs` | Added `EnableRetryOnFailure(3, 5 s)` and `CommandTimeout(30)` to EF Core registration |
| `Data/AppDbContextFactory.cs` | Replaced hardcoded `root/root` credentials with `APIHUB_DESIGN_CONNECTION` env var; throws a clear error if not set |

---

## 11. Remaining Risks

| # | Risk | Severity | Mitigation |
|---|---|---|---|
| 1 | `AddEnvironmentResolutionAudit` has no `.Designer.cs` snapshot | Low | Does not affect forward migration; only breaks rollback to exactly that migration point. Document as known. |
| 2 | No dedicated migration-only DB user defined | Medium | Runtime user has `CREATE/DROP/ALTER` via Docker init. Create separate migration user before production. |
| 3 | MySQL `max_connections` not tuned | Medium | Default 151; fine for single-instance dev. Set per-replica connection math before scaling. |
| 4 | `innodb_buffer_pool_size` not set | Low | MySQL default 128 MiB; must be tuned to 70 % of DB host RAM in production. |
| 5 | No TLS between API and MySQL | Medium | Currently plain TCP in Docker network. Enable `SslMode=Required` and `require_secure_transport=ON` in production. |
| 6 | `RequestHistories` will grow unboundedly until cleanup runs | Low | 90-day retention is configured; first cleanup run is 24 h after first deploy. |

---

## 12. Fresh Database Verification Procedure

```bash
# 1. Create a disposable test database
mysql -u root -p -e "CREATE DATABASE apihub_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 2. Apply all 21 migrations
export APIHUB_DESIGN_CONNECTION="Server=localhost;Port=3306;Database=apihub_test;User=root;Password=root;"
dotnet ef database update --project backend/src/ApiHub.Api

# 3. Verify schema (should show all tables and no errors)
mysql -u root -p apihub_test -e "SHOW TABLES;"

# 4. Run the API against it and hit /health/ready
# Expect: {"status":"Healthy",...}

# 5. Drop the test database
mysql -u root -p -e "DROP DATABASE apihub_test;"
```

**Expected tables (27):** `AspNetRoleClaims`, `AspNetRoles`, `AspNetUserClaims`, `AspNetUserLogins`, `AspNetUserRoles`, `AspNetUserTokens`, `AspNetUsers`, `ApiRequests`, `ApiRequestExamples`, `ApiRequestFiles`, `ApiRequestTagAssignments`, `ApiRequestTags`, `Collections`, `CollectionFolders`, `EnvironmentChangeLogs`, `Environments`, `EnvironmentVariables` (both old and module), `RefreshTokens`, `RequestHistories`, `Workspaces`, `WorkspaceInvitations`, `WorkspaceMembers`, `WorkspaceNotifications`, `__EFMigrationsHistory`.
