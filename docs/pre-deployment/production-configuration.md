# Production Configuration

> Step 356 — Pre-Deployment Readiness  
> Last updated: 2026-12-05

---

## 1. Overview

This document describes all configuration values that must be set before running APIHub in production, what each value controls, and how to supply it. No production credential should ever appear in a git-tracked file.

---

## 2. Backend (ASP.NET Core)

### 2.1 Configuration loading order

The backend loads configuration from these sources, each one overriding the previous:

1. `appsettings.json` (git-tracked — dev defaults only, no secrets)
2. `appsettings.{ASPNETCORE_ENVIRONMENT}.json` (gitignored for Production and Staging)
3. `appsettings.Local.json` (gitignored — local developer overrides)
4. Environment variables (highest priority — used in Docker and production servers)

The `ASPNETCORE_ENVIRONMENT` environment variable selects which environment file is loaded and controls all `IsDevelopment()` / `IsProduction()` checks in the application.

### 2.2 ASPNETCORE_ENVIRONMENT (Release Blocker #1 — fixed)

**Previous state:** `docker-compose.yml` had `ASPNETCORE_ENVIRONMENT: Development`.

**Fixed:** `docker-compose.yml` now sets `ASPNETCORE_ENVIRONMENT: Production`.

A `docker-compose.override.yml` is committed alongside it and sets `ASPNETCORE_ENVIRONMENT: Development`. Docker Compose automatically merges the override file when running `docker compose up` on a developer machine, restoring Development behavior locally without changing the base file.

| Behavior | Development | Production |
|---|---|---|
| Swagger/OpenAPI endpoint at `/openapi/v1.json` | ✅ Mapped | ❌ Not mapped |
| New user email auto-confirmed on register | ✅ Yes | ❌ No — email must be confirmed |
| Refresh-token cookie `Secure` flag | ❌ Off (HTTP dev) | ✅ On (HTTPS required) |
| `appsettings.Production.json` loaded | ❌ | ✅ |
| Detailed exception messages | ✅ | ❌ Redacted |

### 2.3 Required environment variables

All secrets are supplied via environment variables. Set them in the deployment environment (`.env` file for Docker Compose, secrets manager for a cloud deployment).

| Variable | Purpose | Production requirement |
|---|---|---|
| `MYSQL_ROOT_PASSWORD` | MySQL root password | Strong random password |
| `MYSQL_DATABASE` | Database name | e.g. `apihub` |
| `MYSQL_USER` | App DB user | e.g. `apihub_user` |
| `MYSQL_PASSWORD` | App DB password | Strong random password |
| `REDIS_PASSWORD` | Redis AUTH password | Strong random password |
| `JWT_KEY` | HMAC-SHA256 signing key | ≥ 32 random bytes; startup guard rejects the placeholder value |
| `EMAIL_SENDER_ADDRESS` | From address for outbound email | Your Gmail address |
| `EMAIL_USERNAME` | SMTP username | Your Gmail address |
| `EMAIL_PASSWORD` | SMTP password | Gmail App Password (not account password) |
| `EMAIL_WEBAPP_BASE_URL` | Base URL in email links | `https://your-domain.example.com` |
| `ALLOWED_ORIGIN_WEB` | Web app CORS origin | `https://your-domain.example.com` |
| `ALLOWED_ORIGIN_DESKTOP` | Desktop dev origin | `http://localhost:1420` (Tauri release builds use `tauri://localhost`, set via docker-compose) |
| `FileStorage__RootPath` | Path for uploaded request files | `/app/data/request-files` (matches Docker volume mount) |
| `DataProtection__KeysPath` | ASP.NET Data Protection key directory | `/app/data-protection-keys` (matches Docker volume mount) |

### 2.4 Startup guards

The application fails at startup (before accepting any requests) if:

- `Jwt:Key` is empty, matches the placeholder `CHANGE_THIS*`, or is under 32 bytes
- `ConnectionStrings:DefaultConnection` is empty
- `ConnectionStrings:Redis` is empty

This prevents a misconfigured instance from silently accepting requests with an insecure JWT signing key.

### 2.5 CORS origins

`docker-compose.yml` now explicitly sets indices 0–3 so the full effective CORS policy is predictable:

| Index | Variable | Default value | Purpose |
|---|---|---|---|
| 0 | `ALLOWED_ORIGIN_WEB` | `http://localhost:3000` (dev fallback) | Web app origin |
| 1 | `ALLOWED_ORIGIN_DESKTOP` | `http://localhost:1420` (dev fallback) | Desktop dev server |
| 2 | (hardcoded) | `tauri://localhost` | Desktop release builds |
| 3 | (hardcoded) | `https://tauri.localhost` | Desktop release builds (Windows/Linux) |

**Production change required:** Set `ALLOWED_ORIGIN_WEB=https://your-domain.example.com` in the production `.env`.

The base `appsettings.json` retains localhost origins as a fallback for `dotnet run` outside Docker. `http://localhost:5001` (the Docker port mapping for the API itself) was removed — it was never a valid CORS client origin.

### 2.6 Connection strings

The connection strings in `appsettings.json` contain dev-only credentials (`apihub_dev` password) for use with `dotnet run` outside Docker. These are always overridden in Docker and in production via environment variables.

**Never put production credentials in `appsettings.json`** — it is git-tracked.

### 2.7 Email

`Email:WebAppBaseUrl` must point to the production web domain so password-reset and email-confirmation links work. Set via `EMAIL_WEBAPP_BASE_URL` in the production `.env`. The default in `appsettings.json` (`http://localhost:3000`) must not be used in production.

### 2.8 Serilog

| Environment | Log level | Output |
|---|---|---|
| Development | Debug | Console (human-readable template) + rolling file |
| Staging | Information | Console (JSON) |
| Production | Warning (framework), Information (ApiHub.*) | Console (JSON) only — no file sink |

Production logs to console in JSON format for capture by a container log driver. Health-check request noise is filtered via a custom `HealthCheckLogFilter` (Step 345).

---

## 3. Web App (Next.js)

### 3.1 NEXT_PUBLIC_API_URL

Set in `apps/web/.env.local` for local development (gitignored). In production, supply as a build-time environment variable:

```bash
NEXT_PUBLIC_API_URL=https://your-api.example.com npm run build
```

The default fallback in `src/lib/api.ts` and `next.config.ts` is `http://localhost:5072` — this is a local dev fallback and must not reach a production binary.

### 3.2 HTTPS enforcement guard (Release Blocker #4 — fixed)

`next.config.ts` now throws at build time if `NEXT_PUBLIC_API_URL` starts with `http://` and is not a localhost address:

```
Error: NEXT_PUBLIC_API_URL must use HTTPS in production builds. Got: http://api.example.com
Set NEXT_PUBLIC_API_URL=https://your-api.example.com before running next build.
```

The guard runs only when `NODE_ENV=production` (i.e. during `next build`), so local `next dev` with `http://localhost:*` is unaffected.

### 3.3 Content Security Policy

`next.config.ts` derives the `connect-src` value from `NEXT_PUBLIC_API_URL` at build time, so the CSP automatically covers the production API domain and its matching WebSocket scheme.

---

## 4. Desktop App (Tauri + React/Vite)

### 4.1 VITE_API_URL

Set in `apps/desktop/.env` for local development (gitignored). **A `.env.example` is now committed** at `apps/desktop/.env.example` as a template.

Vite embeds `VITE_API_URL` at build time via `import.meta.env.VITE_API_URL`. The fallback is `http://localhost:8080`; it is never reached in a correctly configured build. Release binaries must be built with:

```bash
VITE_API_URL=https://your-api.example.com npm run tauri build
```

### 4.2 CSP in production build

`tauri.conf.json` sets a strict `connect-src https: wss:` policy for production builds, allowing only HTTPS and WSS outbound connections. `tauri.dev.conf.json` relaxes this to include `http://localhost:*` for development.

### 4.3 Updater endpoint (Release Blocker #6 — pending)

`tauri.conf.json` contains a placeholder updater endpoint:

```
https://releases.apihub.example.com/update/stable/{{target}}/{{arch}}/{{current_version}}
```

This must be replaced with the real update server URL before shipping desktop binaries. Until then the auto-update feature will fail silently (Tauri treats a 404 response as "no update available"). See Step 358 for the full desktop release checklist.

---

## 5. Secrets Management

### 5.1 Git exclusion

The following files are gitignored and must never be committed:

| File | Contains |
|---|---|
| `.env` | MySQL, Redis, JWT, SMTP credentials |
| `apps/web/.env.local` | `NEXT_PUBLIC_API_URL` for local dev |
| `apps/desktop/.env` | `VITE_API_URL` for local dev |
| `backend/src/ApiHub.Api/appsettings.Local.json` | Backend local overrides |
| `backend/src/ApiHub.Api/appsettings.Production.json` | Production backend config |
| `backend/src/ApiHub.Api/appsettings.Staging.json` | Staging backend config |

The `.gitignore` explicitly allows `.env.example` files so their templates are tracked.

### 5.2 .env.example files

Three `.env.example` files are committed with placeholder values:

| File | Variables |
|---|---|
| `.env.example` | MySQL, Redis, JWT, Email, CORS origins |
| `apps/web/.env.example` | `NEXT_PUBLIC_API_URL` |
| `apps/desktop/.env.example` | `VITE_API_URL` (new in this step) |

None contain real credentials. `EMAIL_WEBAPP_BASE_URL` default was updated from `http://localhost:3000` to `https://your-domain.example.com` to make the production requirement explicit.

### 5.3 JWT key generation

Generate a secure key with:

```bash
openssl rand -base64 32
```

The result is 44 characters of Base64, well above the 32-byte (256-bit) minimum.

---

## 6. Release Blockers Status After This Step

| # | Blocker | Status |
|---|---|---|
| 1 | `ASPNETCORE_ENVIRONMENT: Development` in docker-compose.yml | ✅ **Fixed** — `Production` in base file; `docker-compose.override.yml` restores `Development` for local dev |
| 4 | No HTTPS enforcement guard for `NEXT_PUBLIC_API_URL` | ✅ **Fixed** — `next.config.ts` throws at `next build` if `http://` non-localhost URL is set |
| 2 | JWT key startup guard | ✅ Fixed in Step 348 |
| 3 | Refresh token HttpOnly cookie | ✅ Fixed in Step 348 |
| 5 | Production API host, TLS, DNS | ⏳ Infrastructure step (Step 360) |
| 6 | Desktop updater placeholder endpoint | ⏳ Desktop release step (Step 358) |
| 7 | macOS code signing and notarization | ⏳ Desktop release step (Step 358) |
