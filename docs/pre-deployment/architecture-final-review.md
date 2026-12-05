# APIHub — Architecture Final Review

> Step 344 — Pre-Deployment Readiness  
> Date: 2026-12-05  
> Status: Complete — no code changes made in this step.

---

## 1. Current Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                            CLIENTS                                    │
│                                                                      │
│  ┌─────────────────────────┐      ┌──────────────────────────────┐  │
│  │  Next.js Web App        │      │  Tauri Desktop App           │  │
│  │  (Browser, port 3000)   │      │  (Native window, port 1420)  │  │
│  │                         │      │                              │  │
│  │  • React, App Router    │      │  • React 18 + Vite           │  │
│  │  • JWT in memory        │      │  • JWT in memory             │  │
│  │  • Refresh token in     │      │  • Refresh token in OS       │  │
│  │    localStorage ⚠️       │      │    keychain (Rust keyring)   │  │
│  │  • SignalR WS           │      │  • SignalR WS                │  │
│  │  • No offline mode      │      │  • SQLite offline cache      │  │
│  └───────────┬─────────────┘      └──────────────┬───────────────┘  │
└──────────────┼──────────────────────────────────-┼──────────────────┘
               │  HTTPS + WSS (REST + SignalR)      │
               ▼                                    ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     REVERSE PROXY  (not yet provisioned)             │
│                   TLS termination · routing · security headers        │
└─────────────────────────────────────┬───────────────────────────────┘
                                      │  HTTP (internal)
                                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│                   ASP.NET Core .NET 10 API                           │
│                   Container port 8080 → host port 5001               │
│                                                                      │
│  Modular Monolith:                                                   │
│  ┌──────────┐ ┌──────────┐ ┌───────────┐ ┌──────────┐ ┌─────────┐ │
│  │ Identity │ │Workspaces│ │Collections│ │Environ-  │ │Realtime │ │
│  │ Module   │ │ Module   │ │  Module   │ │ments     │ │ Module  │ │
│  └──────────┘ └──────────┘ └───────────┘ │ Module   │ └─────────┘ │
│                                           └──────────┘             │
│  Cross-cutting: Serilog · Health Checks · CORS · Data Protection    │
│  Worker: RequestHistoryCleanupService (IHostedService)              │
└──────┬────────────────────────────────────────────┬────────────────┘
       │  EF Core 9 / Pomelo 9                       │  StackExchange.Redis 2.8
       ▼                                             ▼
┌──────────────┐                           ┌─────────────────┐
│  MySQL 8.4   │                           │   Redis 7.4     │
│  (port 3307) │                           │   (port 6379)   │
│  Persistent  │                           │  Session cache  │
│  data store  │                           │  (connected;    │
└──────────────┘                           │  not yet used   │
                                           │  for SignalR    │
                                           │  backplane)     │
                                           └─────────────────┘
┌─────────────────────────────────────────────────────────────────────┐
│                     PERSISTENT FILE STORAGE                          │
│            Docker volume: apihub_request_files                       │
│            Mounted at: /app/data/request-files                       │
│            Max file size: 10 MiB per file                            │
└─────────────────────────────────────────────────────────────────────┘
```

**Verification:** The diagram matches the actual implementation in `docker-compose.yml`, `Program.cs`, and service registrations. No discrepancies found.

---

## 2. Target Production Architecture

The target architecture adds a reverse proxy, moves the database outside of Docker Compose for durability, and provisions real TLS. The application code does not change.

```
Internet
   │
   ▼ HTTPS / WSS (443)
┌─────────────────────────────────────────────────────────┐
│  Reverse Proxy (nginx / Caddy / cloud LB)                │
│  • TLS termination with valid certificate                │
│  • Route / → Next.js app                                 │
│  • Route /api/, /hubs/ → ASP.NET Core API                │
│  • Add HSTS, X-Forwarded-For, X-Real-IP                  │
│  • Rate limiting at proxy layer                          │
└──────────────────┬───────────────────────────────────────┘
                   │ HTTP (internal network)
         ┌─────────┴─────────┐
         ▼                   ▼
┌─────────────────┐  ┌──────────────────────────────────────┐
│  Next.js        │  │  ASP.NET Core .NET 10 API             │
│  Production App │  │  Single container, single instance    │
│  (SSR build)    │  │  ASPNETCORE_ENVIRONMENT: Production   │
└─────────────────┘  │  ASPNETCORE_URLS: http://+:8080       │
                     └──────┬──────────────────┬─────────────┘
                            │ EF Core 9        │ StackExchange.Redis
                            ▼                  ▼
                     ┌──────────────┐  ┌──────────────┐
                     │  MySQL 8.4   │  │  Redis 7.4   │
                     │  (managed or │  │  (managed or │
                     │  dedicated)  │  │  container)  │
                     └──────────────┘  └──────────────┘
                                       ┌──────────────┐
                                       │  File volume │
                                       │  (persistent │
                                       │  mount)      │
                                       └──────────────┘
```

**Key decisions for production:**
- Web app and API run in separate containers.
- Reverse proxy is the only public entry point.
- Internal services communicate over a private Docker network — no exposed ports except the proxy.
- MySQL and Redis should not be on exposed host ports in production.

---

## 3. Component Responsibilities

| Component | Responsibility | Stateful? |
|---|---|---|
| Next.js web app | UI, SSR, auth session in memory/localStorage, SignalR WS | No (stateless per request) |
| Tauri desktop app | UI, offline SQLite cache, OS keychain, SignalR WS | Yes (local SQLite) |
| ASP.NET Core API | Business logic, REST endpoints, SignalR hub, request execution proxy | In-memory presence only |
| MySQL | All persistent application data: users, workspaces, collections, requests, environments, history | Yes |
| Redis | Currently: connection multiplexer registered, health check runs. Not yet used for caching or SignalR backplane | No active state |
| File volume | Binary file attachments uploaded via API (10 MiB max per file, 5 MiB max response body) | Yes |
| Data Protection keys volume | ASP.NET Core Data Protection key ring for cookie encryption | Yes |

**Redis clarification:** Redis is wired via `IConnectionMultiplexer` and passes health checks, but no application code currently reads or writes to Redis for caching or pub/sub. It is infrastructure-ready for a SignalR backplane when horizontal scaling is required.

---

## 4. Authentication Boundaries

### 4.1 JWT Access Token

- Generated by `TokenService` using HMAC-SHA256.
- Lifetime: 60 minutes (configured in `appsettings.json` as `ExpiryMinutes`; `appsettings.json` default is 60 min, not 15 min — PROJECT_CONTEXT.md says 15 min; actual code is 60 min from config).
- Claims: `sub` (userId), `email`, `jti`, `display_name`, roles.
- Validated on every request via ASP.NET Core JWT Bearer middleware.
- For SignalR: read from `access_token` query string when path starts with `/hubs`.

### 4.2 Refresh Token Rotation

- Generated by `RefreshTokenService` as 64 random bytes, base64url-encoded.
- Stored in MySQL as SHA-256 hash. Raw token is never stored.
- Lifetime: 7 days.
- Family-based rotation: each refresh creates a new token in the same family. Token reuse detection is implicit — the old token hash is overwritten on use.
- On logout: `POST /api/v1/auth/logout` removes the refresh token from the database.

### 4.3 Web Browser Authentication

```
Login → POST /auth/login
  ← access token (JWT, 60 min)
  ← refresh token (opaque string, 7 days)

Storage:
  Access token  → JavaScript memory (api-client TokenManager)
  Refresh token → localStorage ("apihub:refresh_token")  ⚠️ Release blocker #3

Session restore on page load:
  Read refresh token from localStorage
  → POST /auth/refresh → new access token + new refresh token
  → store new refresh token in localStorage

Unauthorized (401):
  → redirect to /login?session=expired
  → clear localStorage refresh token
```

**Known security gap (Release blocker #3):** The refresh token is stored in `localStorage`, making it accessible to JavaScript and therefore vulnerable to XSS attacks. The target architecture is an `HttpOnly` cookie that the browser sends automatically and JavaScript cannot read.

### 4.4 Desktop Authentication

```
Login → POST /auth/login
  ← access token (JWT, 60 min)
  ← refresh token (opaque string, 7 days)

Storage:
  Access token  → JavaScript memory
  Refresh token → OS keychain via Rust `keyring` crate
                  (Tauri command: secure_storage::save_refresh_token)

Session restore on app start:
  invoke("get_refresh_token") → Tauri Rust → OS keychain
  → POST /auth/refresh → new access token
```

The desktop architecture is correct for production. No change needed.

### 4.5 Workspace Authorization

Role hierarchy: `Owner > Admin > Member`.

Enforced by `WorkspaceAuthorizationService` on the backend on every request. The client-side helpers in `workspace-permissions.ts` are UX only and do not affect security.

| Operation | Required role |
|---|---|
| View workspace | Member or higher |
| Manage members | Admin or higher |
| Change roles | Owner only |
| Delete / transfer workspace | Owner only |
| Execute requests | Member or higher |
| Manage collections | Member or higher (all members can CRUD) |

### 4.6 SignalR Authorization

- `WorkspaceHub` is decorated with `[Authorize]`.
- JWT is extracted from `access_token` query string on upgrade.
- `JoinWorkspace` calls `WorkspaceAuthorizationService.CanViewAsync` before adding the connection to the group.
- An expired token during a long-lived connection means subsequent hub method calls will fail authorization. The client must reconnect with a fresh token.

### 4.7 Logout and Token Revocation

- `POST /api/v1/auth/logout` deletes the stored refresh token hash from MySQL.
- Access tokens are not revoked — they expire naturally at 60 minutes.
- **Gap:** A stolen access token is valid for up to 60 minutes after logout. Acceptable at initial launch; mitigation options include reducing access token lifetime to 5–15 minutes or implementing a token denylist in Redis.

---

## 5. Data Flow

### 5.1 REST Request Flow

```
Client
  → HTTPS to reverse proxy
  → HTTP to API container
  → JWT Bearer middleware validates token
  → WorkspaceAuthorizationService checks workspace membership
  → EF Core query to MySQL
  → JSON response
```

### 5.2 Request Execution Flow (server-side proxy)

```
Client → POST /execute
  → API validates JWT and workspace membership
  → PublicOutboundRequestPolicy validates destination URL:
      - Must be HTTP/HTTPS
      - Must not be localhost, .local, .internal, .lan, .home, .test, .invalid
      - DNS resolved; private/reserved IPs blocked (RFC 1918, loopback, link-local, etc.)
  → VariableResolutionService resolves {{variable}} placeholders
  → HttpClient sends request to external server
  → Response capped at 5 MiB body
  → RequestHistoryService saves entry
  → Response returned to client
```

### 5.3 Real-Time Event Flow

```
Client connects: WebSocket upgrade to /hubs/workspaces?access_token=<jwt>
  → JoinWorkspace(workspaceId)
  → WorkspacePresenceService marks user online
  → UserJoined broadcast to group members

API mutation (e.g. collection renamed):
  → REST endpoint saves to MySQL
  → WorkspaceEventPublisher.PublishAsync() → SignalR Clients.Group(workspaceId)
  → All connected clients receive event (CollectionRenamed, RequestUpdated, etc.)

Client disconnects:
  → OnDisconnectedAsync fires
  → WorkspacePresenceService.DisconnectAll → marks user offline
  → UserLeft broadcast to group
```

### 5.4 Invitation Flow

```
Admin invites user → POST /invitations (email)
  → WorkspaceInvitationService creates record + SHA-256 token
  → SmtpEmailService sends link: {WebAppBaseUrl}/accept-invitation?token=<raw>

Recipient clicks link:
  → /accept-invitation page (web) stores token in sessionStorage if not logged in
  → Redirects to /login if unauthenticated
  → After login, reads token from sessionStorage
  → POST /workspace-invitations/accept
  → Backend: verifies token hash, checks EmailConfirmed, checks email match
  → User added as Member
```

---

## 6. Real-Time Architecture

### 6.1 SignalR Connection Lifecycle

```
1. Client initializes HubConnection (URL: /hubs/workspaces)
2. HTTP upgrade request includes ?access_token=<jwt>
3. Server validates JWT via OnMessageReceived event
4. WebSocket transport established (falls back to Server-Sent Events, then long-polling)
5. Client calls JoinWorkspace(workspaceId) → server adds to SignalR group
6. Mutual presence established

Reconnection:
  Client: exponential backoff reconnect policy in workspace-connection.ts
  On reconnect: fresh access token fetched before upgrade (live accessTokenFactory)
  On reconnect: WorkspaceConnectionManager.restoreWorkspaces re-joins all groups
```

### 6.2 In-Memory Presence State

Both `WorkspaceConnectionTracker` and `WorkspacePresenceService` are registered as **singletons** with `ConcurrentDictionary` / `lock`-based state.

```
WorkspaceConnectionTracker:
  connectionId → Set<workspaceId>
  (which workspaces each connection has joined)

WorkspacePresenceService:
  connectionId → ConnectionInfo(userId, user, workspaceIds)
  workspaceId  → userId → Set<connectionId>   (multi-connection support)
  workspaceId  → userId → WorkspaceUserPresence (display info)
```

**Important characteristics:**
- **State lives in process memory.** It does not survive an API restart.
- **On API restart:** All connections drop. Clients reconnect via exponential backoff. Presence is rebuilt organically as clients reconnect and call `JoinWorkspace`. No data is lost — presence is derived from live connections.
- **Multi-tab support:** A user opening the same workspace in two tabs is tracked correctly. `WorkspacePresenceService.Connect` returns `becameOnline = true` only on the first connection; `Disconnect` returns `becameOffline = true` only when the last connection closes.
- **No expiry timer:** Presence entries are removed only on explicit `LeaveWorkspace` or `OnDisconnectedAsync`. Stale presence entries cannot accumulate because all entries are keyed by live connection IDs.

### 6.3 Single-Instance Requirement

The in-memory singleton design requires a **single API instance**. Running two API containers would split presence state: users connected to instance A are invisible to users connected to instance B.

**Decision:** Single-instance deployment is acceptable for initial launch.

**Scaling trigger:** When load requires more than one API container, add a Redis SignalR backplane:

```csharp
// Future: replace builder.Services.AddSignalR() with:
builder.Services.AddSignalR()
    .AddStackExchangeRedis(redisConnectionString);
```

This redistributes group messages across instances. Redis is already wired — the backplane would reuse the existing `IConnectionMultiplexer` registration.

### 6.4 Event Types (12 total)

| Event | Direction |
|---|---|
| `CollectionCreated` / `CollectionUpdated` / `CollectionDeleted` | Server → group |
| `FolderCreated` / `FolderUpdated` / `FolderDeleted` | Server → group |
| `RequestCreated` / `RequestUpdated` / `RequestDeleted` | Server → group |
| `UserJoined` / `UserLeft` | Server → group (presence) |
| `UserStartedTyping` / `UserStoppedTyping` | Server → group (activity) |
| `UserStartedEditing` / `UserStoppedEditing` | Server → group (activity) |

---

## 7. Database and Migration Strategy

### 7.1 Schema Ownership

EF Core 9 + Pomelo 9 owns the schema. All schema changes are made through EF Core migrations.

**Constraint:** Do not upgrade to EF Core 10. Pomelo.EntityFrameworkCore.MySql is not yet compatible.

### 7.2 Migration Inventory

21 migrations exist as of Step 344 (42 files = 21 migrations × designer + implementation). Latest migration: `20261128072352_RepairEnvironmentAuditJsonColumn`.

### 7.3 Migration Execution Strategy

**Current behavior:** The Dockerfile does not run migrations automatically. The API does not call `Database.MigrateAsync()` on startup.

**Recommended production strategy:**

```bash
# Run migrations as a separate deployment step, before starting the new API container:
dotnet ef database update --project backend/src/ApiHub.Api

# Or use the EF Core bundle approach:
dotnet ef migrations bundle --output migrate
./migrate --connection "..."
```

**Rationale:**
- Migrations run as a controlled, audited operation.
- No risk of partial migration during rolling restart.
- If migration fails, the old container stays running.

**Rollback:** EF Core does not auto-rollback. For destructive migrations, write a `Down()` method and test it. Keep the previous migration bundle artifact available.

### 7.4 Database Connection Management

- EF Core uses a scoped `AppDbContext` (one per HTTP request).
- Pomelo manages a connection pool internally.
- No explicit `Max Pool Size` configured — Pomelo defaults apply.
- Connection string is injected via environment variable in production (never committed to source control).

### 7.5 Schema Compatibility During Upgrades

- Additive changes (new nullable columns, new tables) are backward compatible — old API version continues running while migration completes.
- Breaking changes (column renames, NOT NULL additions without defaults) require coordinated deployment: migrate → deploy new API.

---

## 8. Infrastructure Topology

### 8.1 Current Development Topology

```
Host machine
├── Docker: apihub-mysql   (MySQL 8.4, host port 3307)
├── Docker: apihub-redis   (Redis 7.4, host port 6379)
├── Docker: apihub-api     (ASP.NET Core, host port 5001)
├── Node: web dev server   (Next.js, port 3000)
└── Volumes: mysql_data, redis_data, apihub_request_files, apihub_dataprotection
```

**Release blocker #1:** `ASPNETCORE_ENVIRONMENT: Development` is hardcoded in `docker-compose.yml`. In Development mode, the API auto-confirms email on registration and exposes the OpenAPI endpoint. This must be `Production` before any public deployment.

### 8.2 Target Production Topology

```
Production server (single host, single instance)
├── Container: reverse-proxy  (nginx/Caddy, ports 80 + 443)
├── Container: web             (Next.js SSR, internal only)
├── Container: api             (ASP.NET Core, internal only)
├── Container: mysql           (internal only, no host port exposure)
├── Container: redis           (internal only)
└── Volumes: mysql_data, redis_data, apihub_request_files, apihub_dataprotection
```

Internal services communicate on a Docker bridge network. Only the reverse proxy is exposed to the internet.

### 8.3 Data Protection Keys

ASP.NET Core Data Protection keys are persisted to a Docker volume (`apihub_dataprotection` → `/app/data-protection-keys`). These keys protect cookie encryption and anti-forgery tokens.

**Important:** This volume must be preserved across container recreations. Losing it invalidates all existing cookies and forces all users to re-authenticate.

### 8.4 File Storage

Request file attachments are stored on a Docker volume (`apihub_request_files` → `/app/data/request-files`). This volume must also be preserved. No external object storage (S3, GCS) is used.

---

## 9. Scalability Considerations

### 9.1 Single Points of Failure

| Component | Failure mode | Recovery |
|---|---|---|
| API process crash | All users disconnected; SignalR presence lost | Docker `restart: unless-stopped`; clients reconnect |
| MySQL unavailable | All reads/writes fail; API returns 503 | Health check at `/health/ready`; fix DB, API recovers |
| Redis unavailable | Health check fails but no app feature breaks (Redis not actively used yet) | Tolerated until backplane is added |
| File volume full | File uploads fail with 500 | Monitor volume utilization |
| Data Protection key loss | Re-authentication required for all users | Backup the `apihub_dataprotection` volume |
| SignalR disconnect | Clients show reconnecting banner; re-join groups on reconnect | Clients handle via exponential backoff |

### 9.2 Horizontal Scaling Blockers

Before adding a second API instance:

1. **SignalR backplane required** — add `AddStackExchangeRedis()` to `Program.cs`.
2. **In-memory singletons** — `WorkspaceConnectionTracker`, `WorkspacePresenceService`, `WorkspaceActivityService` are all in-memory. They must move to Redis-backed storage or the backplane must route presence events.
3. **Data Protection keys** — must be shared across instances (already using filesystem persistence; a shared volume works, or switch to Redis key storage).

### 9.3 Scaling Triggers

Scale up (vertical) when:
- API CPU consistently > 70% under normal load.
- MySQL query time > 200 ms on common queries.
- Request history table > 10 million rows (consider partitioning).

Scale out (horizontal) when:
- Single instance cannot handle concurrent WebSocket connections.
- Background job processing blocks API request handling.

### 9.4 Database Connection Exhaustion

MySQL default `max_connections = 151`. With a scoped `AppDbContext`, each concurrent request holds a connection for its lifetime. No explicit connection pool cap is configured.

**Recommendation:** Set `Max Pool Size=20;Min Pool Size=5` in the production connection string to cap per-API-instance pool usage.

### 9.5 Background Jobs

One `IHostedService` runs: `RequestHistoryCleanupService`. It deletes history entries older than `RequestHistory:RetentionDays` (default 90 days). If the job fails it logs an error but does not crash the API. No job state is persisted — it re-runs on next API restart.

---

## 10. Architectural Decisions and Deferred Improvements

### Decisions Made

| Decision | Rationale |
|---|---|
| Modular monolith, not microservices | Appropriate for initial launch size and team; avoids distributed systems complexity prematurely |
| Single API instance at launch | In-memory presence is simpler and sufficient; Redis backplane deferred until load warrants it |
| EF Core 9 / Pomelo 9 pinned | Pomelo is not compatible with EF Core 10 yet; do not upgrade |
| No auto-migration on startup | Controlled deployment operation; prevents race conditions on restart |
| Server-side HTTP proxy (`/execute`) | API acts as proxy for all outbound requests; enables SSRF protection and history recording |
| SSRF protection via `PublicOutboundRequestPolicy` | Validates DNS resolution; blocks private IPs, RFC 1918 ranges, .local/.internal domains |
| File storage on Docker volume (not object storage) | Sufficient for initial launch; S3/GCS migration deferred to Phase 10 |
| Redis wired but not used for caching | Infrastructure ready; no premature optimization |
| Desktop uses OS keychain; web uses localStorage | Desktop is correct. Web localStorage is a known release blocker (see #3) |

### Deferred Improvements (not blockers for initial launch)

| Item | When to address |
|---|---|
| HttpOnly cookie for web refresh token | Before public launch (Release blocker #3) |
| Redis SignalR backplane | Before adding second API instance |
| Access token denylist in Redis | If 60-minute post-logout window is unacceptable |
| MySQL connection pool cap | Before production deployment |
| External file storage (S3/GCS) | When Docker volume management becomes operationally difficult |
| Nonce-based CSP (remove `unsafe-inline`) | Phase 10 security hardening |
| Request history table partitioning | When table exceeds ~10 million rows |
| Environment variable encryption at rest | Phase 10 data protection hardening |

---

## 11. Backend Module Review

### Module Boundaries

Each module under `Modules/` owns its models, services, and endpoint mappings. Cross-module access is acceptable through shared `AppDbContext` queries — this is expected in a modular monolith. There are no circular dependencies: all modules depend downward on `Data/` and `Infrastructure/`, never on each other's service layer.

```
Identity     → no module deps
Workspaces   → Identity (ApplicationUser, via DbContext)
Collections  → Workspaces (WorkspaceAuthorizationService)
Environments → Workspaces (WorkspaceAuthorizationService)
Realtime     → Workspaces (WorkspaceAuthorizationService, WorkspaceActivityService)
              → Collections (via DbContext for request existence check)
```

**Finding:** `WorkspaceHub.cs` imports `AppDbContext` directly for the request existence check in `EnsureRequestAccess`. This is acceptable — it avoids adding a dependency on a Collections service from the Realtime module. The query is minimal (`AnyAsync`).

### Service Lifetime Correctness

| Service | Lifetime | Correctness |
|---|---|---|
| `AppDbContext` | Scoped | ✅ One per request |
| `WorkspaceConnectionTracker` | Singleton | ✅ Must be singleton (connection map) |
| `WorkspacePresenceService` | Singleton | ✅ Must be singleton (presence map) |
| `WorkspaceActivityService` | Singleton | ✅ Must be singleton (activity map) |
| `WorkspaceEventPublisher` | Scoped | ✅ Uses `IHubContext<T>` which is singleton-safe |
| `EnvironmentVariableExtractor` | Singleton | ✅ Stateless utility |
| `EnvironmentVariableReferenceScanner` | Singleton | ✅ Stateless utility |
| All other services | Scoped | ✅ Appropriate |

No captive dependency issues found (no singleton holding a scoped service).

---

## 12. Documentation Status

| Deliverable | Status |
|---|---|
| `docs/pre-deployment/architecture-final-review.md` | ✅ Created (this document) |
| `PROJECT_CONTEXT.md` updated with Step 344 | ✅ Updated |
| `docs/pre-deployment/project-wide-audit.md` | ✅ Exists (Step 343) |

---

## Completion Checklist (Step 344)

| Item | Status |
|---|---|
| 1. Current architecture diagram | ✅ |
| 2. Target production architecture | ✅ |
| 3. Backend module review | ✅ |
| 4. Authentication architecture | ✅ |
| 5. SignalR and Redis strategy | ✅ |
| 6. Database and migration strategy | ✅ |
| 7. Infrastructure topology | ✅ |
| 8. Scalability limitations | ✅ |
| 9. Architectural decisions | ✅ |
| 10. Documentation status | ✅ |

No application code was modified in this step.

**Next step:** Step 345 — Backend Production Readiness (starting with the 7 release blockers from Step 343).
