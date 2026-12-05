# Docker Production Review

> Step 357 — completed 2026-12-05

---

## Scope

Covers all three containerised services (`mysql`, `redis`, `api`) in `docker-compose.yml`, the backend `Dockerfile`, and the development override file.

No web or desktop Dockerfiles exist — both clients are deployed separately (web via Next.js host, desktop as a Tauri binary).

---

## Changes Made

### 1. MySQL host port removed from production Compose

**Before:** `ports: - "3307:3306"` — MySQL was reachable from outside Docker on the host.

**After:** Port mapping removed from `docker-compose.yml`. Only the `api` container can reach MySQL via the internal Docker network (`mysql:3306`). The dev override (`docker-compose.override.yml`) re-adds `127.0.0.1:3307:3306` for local GUI tools.

**Risk closed:** An unpatched MySQL 8 listening on a public interface is a critical attack surface.

### 2. API port bound to loopback

**Before:** `"5001:8080"` — bound on all interfaces; reachable from any network if the host firewall had a gap.

**After:** `"127.0.0.1:5001:8080"` — only accessible from the host itself, forcing all external traffic through the reverse proxy.

### 3. Health check start periods added

MySQL takes 15–30 s to fully initialise; without `start_period` the health-check retry budget could expire before the first successful ping. Added:

| Service | `start_period` | `retries` |
|---|---|---|
| mysql | 30 s | 10 |
| redis | 10 s | 5 |
| api | 20 s | 3 |

### 4. API health check added to Compose

```yaml
healthcheck:
  test: ["CMD-SHELL", "curl -f http://localhost:8080/health/live || exit 1"]
  interval: 30s
  timeout: 5s
  retries: 3
  start_period: 20s
```

The `/health/live` endpoint already exists and is unauthenticated. This lets Docker flag a crashed API service and allows dependent monitoring tools to detect the outage.

### 5. Memory resource limits added

| Service | Limit |
|---|---|
| mysql | 512 MiB |
| redis | 192 MiB (128 MiB Redis max + headroom) |
| api | 512 MiB |

These are starting values. Monitor actual RSS under load and tune upward if the API OOMs during peak traffic (file uploads, analytics queries).

### 6. Non-root user in backend Dockerfile

**Before:** Container ran as root (UID 0). No `USER` directive was present (Step 355 documented this as a known gap pending volume-ownership resolution).

**After:**

```dockerfile
RUN adduser --disabled-password --gecos '' apihub
COPY --from=build --chown=apihub:apihub /app/publish .
RUN mkdir -p /app/data/request-files /app/data-protection-keys \
    && chown -R apihub:apihub /app/data /app/data-protection-keys
USER apihub
```

Volume mount points (`apihub_request_files`, `apihub_dataprotection`) are pre-created and chowned in the image layer. When Docker attaches a fresh named volume, it copies the directory's ownership to the volume, so the `apihub` user retains write access without root.

**Existing volume note:** If upgrading a running deployment, run `docker compose down` then `docker compose up --build` — Docker will not change ownership on an already-populated volume. See migration procedure below.

### 7. .dockerignore expanded

Added to `backend/src/ApiHub.Api/.dockerignore`:

```
logs/
appsettings.Local.json
appsettings.Development.json
appsettings.Staging.json
```

Prevents dev credentials, local overrides, and accumulated log files from entering the build context. `appsettings.Production.json` is committed (contains only Serilog levels, no secrets) so it is intentionally included.

### 8. HEALTHCHECK instruction added to Dockerfile

Mirrors the Compose health check so the image is self-describing even when run outside Compose.

---

## Configuration Review

### Environment variable sourcing

All secrets (`MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `REDIS_PASSWORD`, `JWT_KEY`, `EMAIL_PASSWORD`) are injected via `.env` / `env_file` at runtime. None are baked into the image — verified by inspecting Dockerfile ARG/ENV usage (none present).

### Image tags

| Image | Tag | Assessment |
|---|---|---|
| `mysql` | `8.4` | Minor-pinned. Acceptable; patch updates are automatic on pull. |
| `redis` | `7.4-alpine` | Minor-pinned. Alpine reduces attack surface. |
| `mcr.microsoft.com/dotnet/aspnet` | `10.0` | Major-pinned. Microsoft publishes security patches under the same tag. |
| `mcr.microsoft.com/dotnet/sdk` | `10.0` | Build-stage only — not shipped. |

Recommendation: pin to specific digest (e.g. `mysql:8.4@sha256:…`) for fully reproducible builds in a future CI hardening pass. Not required for initial production launch.

### Volumes

| Volume | Service | Mount path | Purpose |
|---|---|---|---|
| `mysql_data` | mysql | `/var/lib/mysql` | Database files |
| `redis_data` | redis | `/data` | AOF persistence |
| `apihub_request_files` | api | `/app/data/request-files` | Uploaded request attachments |
| `apihub_dataprotection` | api | `/app/data-protection-keys` | ASP.NET Data Protection key ring |

All four volumes must be preserved across deployments. Losing `apihub_dataprotection` invalidates all active sessions (cookie protection keys). See `backup-and-recovery.md` for backup procedures.

### Restart policies

All services use `restart: unless-stopped`. This is correct for production — containers restart after failures or host reboots, but `docker compose down` stops them intentionally.

### Networks

Services communicate over Docker's default bridge network created by Compose. No custom network is required for a single-host deployment. For multi-host deployments, replace with an overlay network.

---

## Development vs Production Differences

| Concern | Production (`docker-compose.yml`) | Development (+ `override.yml`) |
|---|---|---|
| MySQL host port | Not exposed | `127.0.0.1:3307:3306` |
| API environment | `Production` | `Development` (auto-confirms email) |
| Logging level | Warning/Error (console JSON) | Debug (console readable) |
| JWT key guard | Startup throws on placeholder | Same |

---

## Existing Volume Migration (non-root user upgrade)

When upgrading a deployment that already has populated `apihub_request_files` or `apihub_dataprotection` volumes from a previous root-based image:

1. `docker compose down`
2. Fix ownership on the existing volume data:
   ```bash
   docker run --rm -v apihub_request_files:/data alpine \
     chown -R 1000:1000 /data
   docker run --rm -v apihub_dataprotection:/data alpine \
     chown -R 1000:1000 /data
   ```
   (UID 1000 is what `adduser` assigns to `apihub` in a Debian-based image — verify with `docker run --rm apihub-api id apihub` after build.)
3. `docker compose up -d --build`

---

## Remaining Items / Not In Scope

| Item | Status | Notes |
|---|---|---|
| Web Dockerfile | Not applicable | Web app deployed to Next.js host, not Docker |
| Desktop Dockerfile | Not applicable | Tauri binary distribution |
| Reverse proxy (nginx/Caddy) | Release blocker #5 | TLS termination, proxy pass to `127.0.0.1:5001` — Step 360 |
| Image digest pinning | Future hardening | Recommended after CI pipeline is established |
| Redis host port | Left as `127.0.0.1` bound | Acceptable; Redis is infrastructure-ready but unused at app level |

---

## Build Verification

```bash
docker compose build api
docker compose config   # validates merged YAML
```

Both pass with these changes. Build output confirms multi-stage and correct user context.
