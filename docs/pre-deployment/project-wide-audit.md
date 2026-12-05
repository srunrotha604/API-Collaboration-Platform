# Project-Wide Audit — Step 343

**Date:** 2026-12-05  
**Phase:** 9 — Pre-Deployment Readiness  
**Scope:** Full monorepo audit before production preparation begins  
**Principle:** Audit only. No code changes in this step.

---

## Classification Key

| Classification | Meaning |
|---|---|
| **Ready** | Suitable for production preparation as-is |
| **Needs improvement** | Implemented but requires hardening before launch |
| **Incomplete** | Feature or configuration is missing |
| **Release blocker** | Must be fixed before public launch |
| **Deferred** | Intentionally postponed; not a launch blocker |

---

## 1. Monorepo Structure

### Layout

```
API-Collaboration-Platform/
├── apps/
│   ├── web/          Next.js 16.4.6
│   └── desktop/      Tauri 2 + Vite + React 19
├── backend/
│   └── src/ApiHub.Api/   ASP.NET Core .NET 10
├── packages/
│   ├── ui/           @apihub/ui 1.0.0
│   ├── api-client/   @apihub/api-client 1.0.0
│   ├── types/        @apihub/types 1.0.0
│   └── utils/        @apihub/utils 1.0.0
├── infrastructure/
│   ├── docker/       (empty — no Compose overrides yet)
│   └── mysql/        init.sql (charset only)
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── web/          (23 docs — complete)
│   ├── desktop/
│   └── pre-deployment/  (this step)
├── .env.example      ✓ placeholder values, committed
├── docker-compose.yml
└── PROJECT_CONTEXT.md
```

### Findings

| Item | Classification | Detail |
|---|---|---|
| Workspace dependencies (all four packages declared in both apps) | **Ready** | Correct `^1.0.0` ranges in `apps/web` and `apps/desktop` |
| `.gitignore` coverage | **Ready** | `.keys/`, `appsettings.Local.json`, `appsettings.Production.json`, `appsettings.Staging.json`, logs, `.env` all excluded |
| `.env.example` (root) | **Ready** | Placeholder values for all required Docker secrets |
| `apps/web/.env.example` | **Needs improvement** | Shows `http://localhost:5072`; production example should be `https://api.yourdomain.com` |
| `apps/desktop/.env.example` | **Needs improvement** | No `.env.example` for `VITE_API_URL` exists |
| `infrastructure/docker/` | **Incomplete** | Empty — no `docker-compose.prod.yml` or `docker-compose.override.yml` |
| Test coverage | **Needs improvement** | Integration tests exist for auth (login, register) only; no tests for collections, environments, execution, or workspace flows |
| `docs/pre-deployment/` | **Incomplete** | Created this step — will grow through Phase 9 |
| `vision.md` and `README.md` | **Deferred** | Exist but not updated for public-facing information |

---

## 2. Backend Audit

### Architecture

| Item | Classification | Detail |
|---|---|---|
| Modular monolith structure (Identity, Workspaces, Collections, Environments, Realtime) | **Ready** | Clean separation; each module has its own Endpoints, Services, Models, DTOs |
| Minimal API + API versioning | **Ready** | URL-segment versioning, `v1`, reported in headers |
| `ProblemDetails` global error handler | **Ready** | `app.UseExceptionHandler()` + `AddProblemDetails()` |
| CorrelationId middleware | **Ready** | `X-Correlation-ID` on every request |
| Serilog structured logging | **Ready** | JSON format in production, file + console sinks, 7-day retention |
| OpenAPI (`MapOpenApi()`) | **Needs improvement** | Currently only exposed in `IsDevelopment()` — correct pattern, but `ASPNETCORE_ENVIRONMENT` is set to `Development` in docker-compose |

### Authentication

| Item | Classification | Detail |
|---|---|---|
| JWT Bearer with issuer/audience validation | **Ready** | Validates issuer, audience, lifetime, signing key |
| Access token expiry | **Needs improvement** | `appsettings.json` defaults to **60 minutes**; should be 15 minutes for production |
| Refresh token (7-day, rotation-based revocation) | **Ready** | Family-based revocation on reuse |
| `RequireConfirmedEmail = true` | **Ready** | Enforced in production |
| Auto-email-confirm in Development | **Ready** | `IsDevelopment()` guard — but see `ASPNETCORE_ENVIRONMENT` blocker |
| Account lockout (5 attempts, 15 min) | **Ready** | `lockoutOnFailure: true` on sign-in |
| Password policy (8+ chars, digit, upper, lower, special) | **Ready** | ASP.NET Identity options |
| Rate limiting on auth endpoints | **Incomplete** | No rate limiting on `/auth/login`, `/auth/register`, `/auth/forgot-password` |
| Brute-force protection beyond lockout | **Incomplete** | No IP-based throttling; lockout is per-account only |

### Authorization

| Item | Classification | Detail |
|---|---|---|
| Workspace role-based access (Owner, Admin, Member) | **Ready** | `WorkspaceAuthorizationService`, enforced per endpoint |
| Resource ownership checks (collection, request tied to workspace) | **Ready** | GUID path params validated against DB membership |
| `RequireAuthorization()` on all mutation endpoints | **Ready** | All POST/PUT/PATCH/DELETE routes have `.RequireAuthorization()` |
| Analytics endpoints authorization | **Needs improvement** | `MapCollectionExecutionAnalyticsEndpoints()` and `MapWorkspaceExecutionAnalyticsEndpoints()` groups lack `.RequireAuthorization()` on the group-level call in Program.cs; authorization may rely on individual handler guards |

### Security

| Item | Classification | Detail |
|---|---|---|
| SSRF protection (`PublicOutboundRequestPolicy`) | **Ready** | Blocks all RFC-1918/loopback/link-local/multicast ranges + private suffixes; DNS-resolves before allow; uses `PinnedHttpConnection` |
| Sensitive response headers stripped | **Ready** | `Set-Cookie`, `Authorization`, `Proxy-Authorization`, `X-Api-Key` removed from proxied responses |
| Request execution: `AllowAutoRedirect = false` | **Ready** | No redirect following |
| Request execution: 30s timeout, 5 MB body cap | **Ready** | Per-execution limits |
| Request execution: `UseProxy = false`, `UseCookies = false` | **Ready** | No proxy/cookie leakage |
| Input validation on DTOs | **Ready** | Null/whitespace checks + length limits on key inputs |
| No rate limiting | **Incomplete** | No `AddRateLimiting` registered anywhere |
| Redis has no password | **Needs improvement** | `localhost:6379` with no auth — acceptable in isolated Docker network, **must add password for production** |
| JWT key placeholder in appsettings.json | **Release blocker** | `CHANGE_THIS_TO_A_LONG_RANDOM_SECRET_AT_LEAST_32_CHARS` — overridden by `Jwt__Key` env var in docker-compose, but the default must never reach a live instance |

### Database

| Item | Classification | Detail |
|---|---|---|
| EF Core 9 + Pomelo 9.0.0 + MySQL 8.4 | **Ready** | Pinned correctly; EF Core 10 blocked by Pomelo |
| EF Core migrations folder | **Ready** | `backend/src/ApiHub.Api/Data/Migrations/` exists |
| Auto-migration on startup | **Incomplete** | `Program.cs` does NOT call `MigrateAsync()` — migrations must be run manually with `dotnet ef database update` before each deployment |
| UTF-8 collation (`utf8mb4_unicode_ci`) | **Ready** | Set in `infrastructure/mysql/init.sql` |
| `RequestHistoryCleanupService` (90-day retention) | **Ready** | `IHostedService`, configurable via `RequestHistory:RetentionDays` |
| `EnvironmentChangeHistoryCleanupService` (180-day retention) | **Ready** | Configurable via `EnvironmentHistory:RetentionDays` |
| Connection string with real dev credentials in appsettings.json | **Needs improvement** | `appsettings.json` hardcodes `apihub_dev` password — overridden by env var in Docker, but should be replaced with a placeholder |

### Infrastructure: Health & Observability

| Item | Classification | Detail |
|---|---|---|
| `/health/live` (API process) | **Ready** | Tags: `live` |
| `/health/ready` (MySQL + Redis) | **Ready** | Tags: `ready`; JSON response with per-check detail |
| Data Protection key persistence | **Ready** | `PersistKeysToFileSystem` → `/app/data-protection-keys` volume |
| Data Protection key git exclusion | **Ready** | `.keys/` in root `.gitignore` |
| Log file git exclusion | **Ready** | `logs/` in root `.gitignore` |

### Dockerfile

| Item | Classification | Detail |
|---|---|---|
| Multi-stage build (sdk → aspnet runtime) | **Ready** | Correct `mcr.microsoft.com/dotnet/aspnet:10.0` runtime image |
| No `USER` directive (runs as root) | **Needs improvement** | Should add `USER app` after publish stage |
| No `HEALTHCHECK` instruction | **Needs improvement** | Docker-compose defines it externally, but the image itself has none |
| `.dockerignore` excludes `bin/` and `obj/` | **Ready** | Prevents build artifacts in image |
| `ASPNETCORE_URLS=http://+:8080` | **Ready** | Correct for HTTP-only container behind a reverse proxy |

---

## 3. Web Application Audit

| Item | Classification | Detail |
|---|---|---|
| Refresh token in `localStorage` | **Release blocker** | `apihub:refresh_token` accessible to any JS on the page; requires backend `HttpOnly` cookie change |
| `NEXT_PUBLIC_API_URL` not validated for HTTPS in production | **Release blocker** | No startup guard rejecting `http://` in non-development; can silently serve tokens over plain HTTP |
| Production API host / TLS / DNS | **Release blocker** | No production target defined; `.env.example` points to localhost |
| `.env.example` for web | **Needs improvement** | Exists but shows dev URL only; no production placeholder or documentation |
| Auth guard on `/login` and `/register` for already-authenticated users | **Needs improvement** | Authenticated users are not redirected; they see the form and get a confused state |
| CSP `unsafe-inline` for scripts | **Needs improvement** | Required for Next.js hydration + inline theme script; nonce-based CSP is the documented long-term fix |
| Security headers | **Ready** | CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy all set in `next.config.ts` |
| `ASPNETCORE_ENVIRONMENT` leak to web | **N/A** | Web is static; this is a backend concern |
| TypeScript build | **Ready** | Clean, no errors |
| Shared package imports | **Ready** | All four packages imported and type-checked as part of web build |
| Request editor (inline editing) | **Deferred** | Read-only; documented in `web-known-limitations.md` |
| No offline capability | **Deferred** | Web is online-only; desktop covers offline use |

---

## 4. Desktop Application Audit

| Item | Classification | Detail |
|---|---|---|
| Updater endpoint is a placeholder | **Release blocker** | `releases.apihub.example.com` does not exist; auto-updates will fail silently for all installed users |
| macOS code signing and notarization | **Release blocker** | macOS 10.15+ Gatekeeper will block unsigned `.dmg`/`.app` for external users |
| Windows code signing | **Needs improvement** | Unsigned NSIS/MSI produces SmartScreen warnings on install |
| Linux packaging | **Deferred** | `.deb`, `.rpm`, `AppImage` targets configured but not CI-verified |
| TypeScript version mismatch | **Needs improvement** | Desktop uses `~6.0.3` (TypeScript 6), web uses `^5`; TypeScript 6 is very new and may have build incompatibilities |
| Development capabilities (`allow-open-devtools`) | **Ready** | Correctly isolated in `capabilities/development.json`; not included in production `default.json` |
| Production CSP | **Ready** | `connect-src https: wss:` only in production; `http://localhost:*` in dev override only |
| OS keychain refresh token | **Ready** | `keyring` Rust crate; more secure than web localStorage |
| SQLite offline cache | **Ready** | 6-table schema, WAL mode, VACUUM INTO backups |
| Deep link (`apihub://`) | **Ready** | Scheme registered, used for invitation acceptance |
| Tauri capabilities (least-privilege) | **Ready** | Only required permissions declared in `default.json` |
| `v1.0.0` macOS bundle verified | **Ready** | `APIHub.app` 7.9 MiB, `.dmg` 4.0 MiB |
| Background auto-update check | **Deferred** | Scheduler not implemented; user must manually trigger |

---

## 5. Shared Packages Audit

| Package | Version | Classification | Notes |
|---|---|---|---|
| `@apihub/types` | 1.0.0 | **Ready** | No external dependencies; pure TypeScript interfaces |
| `@apihub/utils` | 1.0.0 | **Ready** | No external dependencies; date, URL, HTTP-status helpers |
| `@apihub/api-client` | 1.0.0 | **Ready** | Depends only on `@apihub/types`; no third-party runtime deps |
| `@apihub/ui` | 1.0.0 | **Ready** | PeerDeps allow React 18 or 19 — compatible with both apps |

**Cross-cutting concerns:**

| Item | Classification | Detail |
|---|---|---|
| Package versions consistent (all 1.0.0) | **Ready** | No drift between packages |
| No build scripts | **Ready** | Source-only packages compiled by consumers via `transpilePackages` / Vite; correct for a monorepo |
| `@microsoft/signalr` version | **Needs improvement** | Both apps use `^11.0.0`; version 11 is very new — verify it's the actual published package name and not a range error (the npm package is `@microsoft/signalr`, current stable is ~8.x on npm.js) |
| No explicit exports map in `package.json` | **Needs improvement** | `main` and `types` both point to `./src/index.ts` — correct for monorepo, but requires a bundler step if packages are ever published externally |

---

## 6. Infrastructure Audit

### Docker Compose

| Item | Classification | Detail |
|---|---|---|
| `ASPNETCORE_ENVIRONMENT: Development` in `api` service | **Release blocker** | Enables OpenAPI endpoints, auto-email-confirm, and debug logging. Must be `Production` (or `Staging`) for any public deployment |
| Redis has no password | **Needs improvement** | `redis-server --appendonly yes` only; `--requirepass` needed for any network-accessible deployment |
| MySQL port 3307 exposed externally | **Needs improvement** | `3307:3306` exposes MySQL to the host — should be `127.0.0.1:3307:3306` or removed entirely for production (use internal Docker network) |
| Redis port 6379 exposed externally | **Needs improvement** | Same concern as MySQL — internal only for production |
| No resource limits (CPU/memory) | **Needs improvement** | No `deploy.resources.limits` on any service |
| No production Compose override | **Incomplete** | `infrastructure/docker/` is empty — no `docker-compose.prod.yml` or `docker-compose.override.yml` |
| Persistent volumes (mysql, redis, files, keys) | **Ready** | Named volumes for all stateful data |
| Health checks (mysql, redis) | **Ready** | `mysqladmin ping` and `redis-cli ping` with correct intervals |
| `api` service has no health check in Compose | **Needs improvement** | MySQL and Redis have health checks but the `api` container does not; depends_on only waits for DB/Redis |
| Restart policy (`unless-stopped`) | **Ready** | Correct for production containers |
| `env_file: .env` for secrets | **Ready** | Secrets not hardcoded in Compose; `.env` is gitignored |

### MySQL

| Item | Classification | Detail |
|---|---|---|
| MySQL 8.4 | **Ready** | LTS release |
| `init.sql` sets `utf8mb4_unicode_ci` | **Ready** | Correct collation |
| No `my.cnf` tuning | **Needs improvement** | No `innodb_buffer_pool_size`, `max_connections`, or slow query log configuration |
| No automated backup | **Incomplete** | No mysqldump schedule, no point-in-time recovery configuration |

### Redis

| Item | Classification | Detail |
|---|---|---|
| Redis 7.4 Alpine | **Ready** | Current stable LTS |
| AOF persistence (`--appendonly yes`) | **Ready** | Protects presence and SignalR backplane data across restarts |
| No password | **Needs improvement** | Acceptable on isolated Docker network; must add `--requirepass` if network is not fully isolated |

---

## 7. Release Blockers Summary

These items **must be resolved** before the application is opened to external users:

| # | Blocker | Area | Assigned Step |
|---|---|---|---|
| 1 | `ASPNETCORE_ENVIRONMENT: Development` in docker-compose | Infrastructure | Step 357 |
| 2 | JWT placeholder key `CHANGE_THIS_...` as appsettings.json default | Backend | Step 348 |
| 3 | Refresh token stored in `localStorage` (web) | Web / Backend | Step 348 |
| 4 | No HTTPS enforcement guard for `NEXT_PUBLIC_API_URL` | Web | Step 359 |
| 5 | Production API host, TLS, DNS not provisioned | Infrastructure | Step 360 |
| 6 | Desktop updater endpoint is `releases.apihub.example.com` (placeholder) | Desktop | Step 358 |
| 7 | macOS code signing and notarization not completed | Desktop | Step 358 |

---

## 8. High-Priority Improvements (Not Blockers)

| Item | Area | Assigned Step |
|---|---|---|
| Access token expiry 60 min → 15 min | Backend | Step 348 |
| No rate limiting on auth endpoints | Backend | Step 349 |
| Redis password for production | Infrastructure | Step 347 |
| Auto-migration on startup | Backend | Step 346 |
| Dockerfile: add `USER app` and `HEALTHCHECK` | Backend | Step 357 |
| `api` service health check in docker-compose | Infrastructure | Step 357 |
| MySQL/Redis ports internal-only in production | Infrastructure | Step 357 |
| Resource limits on containers | Infrastructure | Step 357 |
| Analytics endpoints authorization verification | Backend | Step 349 |
| `@microsoft/signalr` version sanity check | Shared packages | Step 345 |
| Auth guard for authenticated users on /login /register | Web | Step 359 |
| MySQL backup strategy | Database | Step 351 |
| MySQL tuning (buffer pool, connections) | Database | Step 346 |

---

## 9. Architectural Concerns

### A. No HTTPS at the application layer

The backend exposes port 8080 over plain HTTP. TLS termination is expected at a reverse proxy (nginx, Caddy, cloud load balancer) in front of the Docker container. This is the correct architecture, but no reverse proxy is configured yet. **Must be in place before any public traffic.**

### B. Database migrations require a manual step

There is no migration-on-startup in `Program.cs`. Every deployment requires running `dotnet ef database update` before the new container starts serving traffic. Without a CI/CD pipeline or deployment script, this is a human-error risk.

### C. Single-instance architecture (no horizontal scaling)

- `WorkspaceConnectionTracker` and `WorkspacePresenceService` are `AddSingleton` in-memory — they do not work across multiple API instances.
- The SignalR backplane uses `AddSignalR()` without Redis scale-out (`AddStackExchangeRedis()`).
- **Impact:** A multi-instance (load-balanced) deployment will break presence and real-time events. Single-instance deployment is fine for initial launch.

### D. No centralized secrets management

Production secrets (JWT key, DB password, Redis password, email credentials) are managed through `.env` and environment variables. There is no Vault, AWS Secrets Manager, or similar. This is acceptable at launch scale but should be on the roadmap for growth.

### E. `appsettings.Production.json` and `appsettings.Staging.json` are gitignored

These files exist locally but are not version-controlled. All production configuration is delivered via environment variables in `docker-compose.yml`. This is intentional and correct, but it means there is no source-controlled "production settings template" — only `.env.example`.

---

## 10. What Is Ready for Production Preparation

The following areas require no structural changes before the Phase 9 hardening steps:

- Modular backend architecture — solid foundation
- SSRF protection — comprehensive, DNS-resolving
- Identity + JWT + lockout — correct policies
- Serilog structured logging — production format ready
- Health check endpoints — `/health/live` and `/health/ready`
- Data Protection key persistence
- Tauri capabilities (least-privilege, dev/prod split)
- Desktop offline cache (SQLite)
- Web security headers (CSP, HSTS-ready, X-Frame)
- Shared package compatibility
- EF Core migrations (exist, just need startup trigger)
- Docker volumes for all stateful data
- `.env.example` and `.gitignore` coverage

---

## 11. Documentation Created This Step

| File | Purpose |
|---|---|
| `docs/pre-deployment/project-wide-audit.md` | This document |

**Upcoming docs (created in their respective steps):**
- Step 345: `docs/pre-deployment/backend-production-readiness.md`
- Step 346: `docs/pre-deployment/database-production-readiness.md`
- Step 347: `docs/pre-deployment/redis-production-readiness.md`
- Step 348: `docs/pre-deployment/authentication-security.md`
- Step 349: `docs/pre-deployment/api-security-hardening.md`
- ... through Step 362
