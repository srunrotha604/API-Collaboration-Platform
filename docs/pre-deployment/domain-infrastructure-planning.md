# Domain & Infrastructure Planning

> Step 360 — completed 2026-12-05

---

## 1. Domain Architecture

Base domain: **chabhouy.com** (existing — no purchase required)

| Service | Subdomain | Purpose |
|---|---|---|
| Web application | `https://apihub.chabhouy.com` | Next.js web app served by nginx |
| Backend API | `https://api.apihub.chabhouy.com` | ASP.NET Core API (Docker) |
| Desktop updater | `https://releases.apihub.chabhouy.com` | Tauri OTA update manifests & artifacts |

Release blocker #6 (updater endpoint placeholder) is **resolved** — `tauri.conf.json` now points to `releases.apihub.chabhouy.com`.

---

## 2. Codebase Changes Made This Step

| File | Change |
|---|---|
| `apps/desktop/src-tauri/tauri.conf.json` | Updater endpoint: `releases.apihub.example.com` → `releases.apihub.chabhouy.com` (**blocker #6 closed**) |
| `apps/desktop/src/components/settings/AboutSettings.tsx` | DOCS_URL / SUPPORT_URL → `apihub.chabhouy.com` |
| `apps/desktop/.env.example` | `VITE_API_URL` placeholder → `https://api.apihub.chabhouy.com` |
| `apps/web/.env.example` | Production URL comment → `https://api.apihub.chabhouy.com` |
| `.env.example` (root) | `EMAIL_WEBAPP_BASE_URL` and `ALLOWED_ORIGIN_WEB` → `https://apihub.chabhouy.com` |
| `backend/src/ApiHub.Api/appsettings.json` | Added `https://apihub.chabhouy.com` to `AllowedOrigins` |
| `docs/desktop/desktop-known-limitations.md` | Updated updater endpoint limitation to reflect domain finalized |

---

## 3. Server Requirements

A single VPS running all services via Docker Compose is the minimum viable setup for initial launch.

### Minimum spec
| Resource | Minimum | Recommended |
|---|---|---|
| CPU | 2 vCPU | 4 vCPU |
| RAM | 2 GB | 4 GB |
| Disk | 20 GB SSD | 40 GB SSD |
| OS | Ubuntu 24.04 LTS | Ubuntu 24.04 LTS |
| Docker | 26+ | 27+ |

**Memory breakdown at idle:**
- MySQL 8.4 container limit: 512 MiB (set in `docker-compose.yml`)
- Redis 7.4 container limit: 192 MiB
- API container limit: 512 MiB
- nginx: ~20 MiB
- OS overhead: ~300 MiB
- Total: ~1.5 GB → 2 GB is tight; 4 GB is comfortable

### Persistent volumes required
| Docker volume | Purpose | Backup priority |
|---|---|---|
| `apihub_mysql_data` | All application data | Critical |
| `apihub_request_files` | File attachments uploaded to requests | High |
| `apihub_dataprotection` | ASP.NET Data Protection key ring (losing this logs everyone out) | Critical |
| `apihub_redis_data` | Redis AOF persistence | Low (presence is in-memory anyway) |

---

## 4. DNS Configuration

Create the following DNS A records pointing to the VPS public IP address. TTL of 300 s during initial setup; raise to 3600 s once confirmed stable.

```
apihub.chabhouy.com.          300  IN  A  <VPS_IP>
api.apihub.chabhouy.com.      300  IN  A  <VPS_IP>
releases.apihub.chabhouy.com. 300  IN  A  <VPS_IP>
```

If using Cloudflare: set proxy status to **DNS only (gray cloud)** initially; enable proxied (orange cloud) later for DDoS protection — note Cloudflare will terminate TLS and you must configure `ForwardedHeaders` (already done in `Program.cs` with RFC 1918 trust).

---

## 5. TLS / SSL — Let's Encrypt via Certbot

Install certbot with the nginx plugin on the host (not in Docker — nginx runs on the host as the reverse proxy):

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx \
  -d apihub.chabhouy.com \
  -d api.apihub.chabhouy.com \
  -d releases.apihub.chabhouy.com
```

Certbot will:
1. Obtain a single multi-domain certificate via ACME HTTP-01 challenge
2. Automatically modify the nginx config to add TLS and redirect HTTP → HTTPS
3. Install a systemd timer to auto-renew every 60 days

**Verify renewal works:**
```bash
sudo certbot renew --dry-run
```

---

## 6. Reverse Proxy — nginx

nginx runs on the **host** (not in Docker). It terminates TLS and proxies to the Docker containers.

### `/etc/nginx/sites-available/apihub`

```nginx
# ── Web app (Next.js) ──────────────────────────────────────────────────────
server {
    server_name apihub.chabhouy.com;
    listen 443 ssl;
    # certbot will fill in ssl_certificate / ssl_certificate_key

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options DENY always;

    location / {
        proxy_pass         http://127.0.0.1:3000;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
    }
}

# ── Backend API ────────────────────────────────────────────────────────────
server {
    server_name api.apihub.chabhouy.com;
    listen 443 ssl;
    # certbot will fill in ssl_certificate / ssl_certificate_key

    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # SignalR WebSocket upgrade
    location /hubs/ {
        proxy_pass         http://127.0.0.1:5001;
        proxy_http_version 1.1;
        proxy_set_header   Upgrade           $http_upgrade;
        proxy_set_header   Connection        "upgrade";
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_read_timeout 86400s;
    }

    location / {
        proxy_pass         http://127.0.0.1:5001;
        proxy_set_header   Host              $host;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        client_max_body_size 26m;  # just above Kestrel's 25 MiB body limit
    }
}

# ── Desktop updater (static file server) ──────────────────────────────────
server {
    server_name releases.apihub.chabhouy.com;
    listen 443 ssl;
    # certbot will fill in ssl_certificate / ssl_certificate_key

    root /var/www/apihub-releases;
    autoindex off;

    location / {
        try_files $uri $uri/ =404;
        add_header Cache-Control "public, max-age=300";
    }
}

# ── HTTP → HTTPS redirects (certbot adds these automatically) ─────────────
server {
    listen 80;
    server_name apihub.chabhouy.com api.apihub.chabhouy.com releases.apihub.chabhouy.com;
    return 301 https://$host$request_uri;
}
```

**Enable the site:**
```bash
sudo ln -s /etc/nginx/sites-available/apihub /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

---

## 7. Firewall Rules (ufw)

```bash
sudo ufw allow ssh
sudo ufw allow 80/tcp    # HTTP (for ACME challenge + redirect)
sudo ufw allow 443/tcp   # HTTPS
sudo ufw deny 3306/tcp   # MySQL — never expose to internet (Docker handles internal access)
sudo ufw deny 6379/tcp   # Redis — never expose to internet
sudo ufw deny 5001/tcp   # API — only nginx should reach it (127.0.0.1 bind in docker-compose.yml)
sudo ufw enable
```

The `docker-compose.yml` already binds the API to `127.0.0.1:5001` (Step 357). MySQL port was removed from production compose (Step 357). Redis is bound to `127.0.0.1` in the Docker network. These choices mean the firewall rules above are defense-in-depth, not the primary barrier.

---

## 8. Production `.env` File

The production server `.env` (placed at the repo root beside `docker-compose.yml`) must have:

```bash
# Database
MYSQL_ROOT_PASSWORD=<strong random password>
MYSQL_DATABASE=apihub
MYSQL_USER=apihub_user
MYSQL_PASSWORD=<strong random password>

# Redis
REDIS_PORT=6379
REDIS_PASSWORD=<strong random password>

# JWT — must be at least 32 bytes of random data
JWT_KEY=<64+ char random secret>

# Email (Gmail App Password)
EMAIL_SENDER_ADDRESS=your@gmail.com
EMAIL_USERNAME=your@gmail.com
EMAIL_PASSWORD=xxxx xxxx xxxx xxxx

# Production domain values
EMAIL_WEBAPP_BASE_URL=https://apihub.chabhouy.com
ALLOWED_ORIGIN_WEB=https://apihub.chabhouy.com
ALLOWED_ORIGIN_DESKTOP=http://localhost:1420
```

Generate secrets:
```bash
openssl rand -base64 48   # JWT key (64 chars)
openssl rand -base64 32   # DB passwords
```

---

## 9. Web App Build for Production

```bash
NEXT_PUBLIC_API_URL=https://api.apihub.chabhouy.com npm run build --workspace=@apihub/web
```

The `next.config.ts` HTTPS guard will throw if a non-HTTPS URL is provided (blocker #4, resolved Step 356).

The built output is served from Next.js on port 3000 (nginx proxies to it). Start production server:
```bash
NEXT_PUBLIC_API_URL=https://api.apihub.chabhouy.com npm run start --workspace=@apihub/web
```

For process management, use PM2:
```bash
npm install -g pm2
pm2 start "npm run start --workspace=@apihub/web" --name apihub-web \
  --env NEXT_PUBLIC_API_URL=https://api.apihub.chabhouy.com
pm2 save && pm2 startup
```

---

## 10. Desktop Updater — `releases.apihub.chabhouy.com`

The updater endpoint is a **static file server**. nginx serves files from `/var/www/apihub-releases/`.

### Expected URL pattern
```
GET /update/stable/{target}/{arch}/{current_version}
```
Returns JSON (Tauri 2 updater format) or HTTP 204 (no update available).

### Directory layout
```
/var/www/apihub-releases/
├── update/
│   └── stable/
│       ├── darwin/
│       │   ├── aarch64/
│       │   │   └── 1.0.0        ← JSON response file (no extension)
│       │   └── x86_64/
│       │       └── 1.0.0
│       ├── windows/
│       │   └── x86_64/
│       │       └── 1.0.0
│       └── linux/
│           └── x86_64/
│               └── 1.0.0
└── artifacts/
    ├── APIHub_1.0.1_aarch64.dmg
    ├── APIHub_1.0.1_aarch64.dmg.sig
    ├── APIHub_1.0.1_x64.dmg
    └── ...
```

### Update manifest format (Tauri 2)
```json
{
  "version": "1.0.1",
  "notes": "Bug fixes and performance improvements.",
  "pub_date": "2026-12-15T00:00:00Z",
  "platforms": {
    "darwin-aarch64": {
      "url": "https://releases.apihub.chabhouy.com/artifacts/APIHub_1.0.1_aarch64.dmg",
      "signature": "<contents of .sig file>"
    },
    "darwin-x86_64": {
      "url": "https://releases.apihub.chabhouy.com/artifacts/APIHub_1.0.1_x64.dmg",
      "signature": "<contents of .sig file>"
    },
    "windows-x86_64": {
      "url": "https://releases.apihub.chabhouy.com/artifacts/APIHub_1.0.1_x64_en-US.msi",
      "signature": "<contents of .sig file>"
    },
    "linux-x86_64": {
      "url": "https://releases.apihub.chabhouy.com/artifacts/APIHub_1.0.1_amd64.AppImage",
      "signature": "<contents of .sig file>"
    }
  }
}
```

Each artifact must be signed with `TAURI_SIGNING_PRIVATE_KEY` during CI build (Step 358 CI workflow handles this automatically when the secret is set).

---

## 11. EF Core Database Migration

Run migrations before starting the API container for the first time:

```bash
# From the repo root on the production server
docker compose exec api dotnet ef database update \
  --project /app/ApiHub.Api.csproj
```

Or preferably, run a one-shot migration container before `up`:
```bash
docker compose run --rm api dotnet ef database update
```

---

## 12. Release Blockers Status

| # | Blocker | Status |
|---|---|---|
| 1 | `ASPNETCORE_ENVIRONMENT: Development` in docker-compose | ✅ Step 356 |
| 2 | JWT key placeholder as default | ✅ Step 348 |
| 3 | Refresh token in localStorage | ✅ Step 348 |
| 4 | No HTTPS enforcement guard for NEXT_PUBLIC_API_URL | ✅ Step 356 |
| 5 | Production API host, TLS, DNS not provisioned | ⏳ Requires provisioning (this doc covers the plan) |
| 6 | Desktop updater endpoint is placeholder | ✅ **Step 360** — `releases.apihub.chabhouy.com` committed |
| 7 | macOS code signing and notarization not completed | ⏳ Requires Apple Developer account |

---

## 13. Pre-Launch Checklist

Before going live:

- [ ] VPS provisioned (Ubuntu 24.04 LTS, 4 GB RAM recommended)
- [ ] DNS A records created for all 3 subdomains
- [ ] nginx installed and configured (`/etc/nginx/sites-available/apihub`)
- [ ] TLS certificates obtained via certbot
- [ ] Firewall rules applied (ufw)
- [ ] Production `.env` file created with real secrets (not committed)
- [ ] `docker compose up -d` starts all services
- [ ] EF Core migrations run on fresh database
- [ ] Web app built with `NEXT_PUBLIC_API_URL=https://api.apihub.chabhouy.com`
- [ ] Web app served on port 3000 (PM2 or systemd)
- [ ] API health check passes: `curl https://api.apihub.chabhouy.com/health/live`
- [ ] Login, register, email confirmation tested end-to-end
- [ ] SignalR WebSocket connection verified (check browser DevTools → Network → WS)
- [ ] HSTS header present in nginx responses
- [ ] Cookie `Secure` flag confirmed (browser DevTools → Application → Cookies)
- [ ] `releases.apihub.chabhouy.com` directory created with nginx config
- [ ] CI secrets set: `VITE_API_URL`, `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`
- [ ] macOS code signing configured (blocker #7 — Apple Developer account required)
