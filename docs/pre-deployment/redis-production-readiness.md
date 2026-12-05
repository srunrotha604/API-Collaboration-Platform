# Redis Production Readiness

> Step 347 — Reviewed and hardened 2026-12-05

---

## 1. Redis Version and Deployment Configuration

| Item | Value | Status |
|---|---|---|
| Redis version | 7.4-alpine (Docker image `redis:7.4-alpine`) | ✅ Supported, LTS |
| Persistence | AOF — `--appendonly yes` | ✅ See §7 |
| Memory limit | `--maxmemory 128mb` — added Step 347 | ✅ |
| Eviction policy | `--maxmemory-policy allkeys-lru` — added Step 347 | ✅ |
| Authentication | `--requirepass ${REDIS_PASSWORD}` — added Step 347 | ✅ |
| Data volume | `redis_data` Docker named volume | ✅ |
| Health check | `redis-cli ping` every 10 s, 3 retries | ✅ |
| Host port binding | `127.0.0.1:${REDIS_PORT:-6379}:6379` — loopback only, added Step 347 | ✅ |

**Production notes:**
- Increase `maxmemory` to match anticipated session/cache load. If a SignalR backplane is added, the memory ceiling needs to be re-evaluated — pub/sub message buffers and key volume will grow significantly.
- In production, do not publish the Redis port at all. Remove the `ports:` block from the redis service or use Docker network isolation without host-side exposure.
- Use Redis Sentinel or Redis Cluster for high-availability production deployments. Single-instance Redis is a single point of failure.

---

## 2. Authentication and Network Security

### Authentication

Redis now requires a password in Docker (`--requirepass ${REDIS_PASSWORD}`). The password is supplied via the `.env` file (gitignored).

| Environment | Auth | Notes |
|---|---|---|
| Docker dev (`docker compose up`) | ✅ Required | `REDIS_PASSWORD` from `.env` |
| Local `dotnet run` (against Docker Redis) | Manual | Add `password=<value>` to `appsettings.Local.json` Redis connection string |
| Production | ✅ Required | Strong random password via secrets manager or env injection |

**Local `dotnet run` configuration** (put in `appsettings.Local.json`, gitignored):
```json
{
  "ConnectionStrings": {
    "Redis": "localhost:6379,password=your_dev_password"
  }
}
```

### Network security

| Item | Dev | Production |
|---|---|---|
| Redis container is on a Docker bridge network | ✅ | ✅ |
| Redis port bound to `127.0.0.1` only | ✅ | Remove `ports:` entirely |
| Redis accessible from API container | ✅ via Docker DNS `redis:6379` | ✅ |
| Redis accessible from internet | ❌ Not accessible | ❌ Must not be accessible |

The `.env.example` now includes `REDIS_PASSWORD=change_me`. Copy `.env.example` to `.env` and set a strong password before first use.

---

## 3. ConnectionMultiplexer — Lifetime and Configuration

### Registration (Program.cs — updated Step 347)

```csharp
builder.Services.AddSingleton<IConnectionMultiplexer>(sp =>
{
    var redisLogger = sp.GetRequiredService<ILogger<IConnectionMultiplexer>>();
    var opts = ConfigurationOptions.Parse(redisConnectionString);
    opts.AbortOnConnectFail = false;        // API starts even if Redis is unreachable
    opts.ConnectTimeout = 5_000;            // 5 s connection establishment
    opts.SyncTimeout = 5_000;              // 5 s operation timeout
    opts.ReconnectRetryPolicy = new ExponentialRetry(1_000);  // 1 s base backoff

    var mux = ConnectionMultiplexer.Connect(opts);

    mux.ConnectionFailed   += (_, e) => redisLogger.LogWarning(...);
    mux.ConnectionRestored += (_, e) => redisLogger.LogInformation(...);
    mux.ErrorMessage       += (_, e) => redisLogger.LogError(...);

    return mux;
});
```

| Setting | Value | Reason |
|---|---|---|
| `AbortOnConnectFail = false` | Disabled (don't throw on startup) | Redis downtime must not crash the API — Redis holds no critical application data |
| `ConnectTimeout` | 5 000 ms | Fail fast on unreachable hosts; default is 5 s (explicit) |
| `SyncTimeout` | 5 000 ms | Per-operation timeout; prevents slow Redis from hanging requests |
| `ReconnectRetryPolicy` | Exponential, 1 s base | Reconnects with backoff after transient failures |
| Lifetime | Singleton | One `ConnectionMultiplexer` per process — StackExchange.Redis design requirement |

**Before Step 347:** `ConnectionMultiplexer.Connect(string)` was called synchronously at DI build time with `AbortOnConnectFail` defaulting to `true`. A Redis outage at API startup would throw an unhandled exception and crash the process, even though Redis holds no application data. This is now fixed.

---

## 4. Redis Usage Across APIHub

| Component | Uses Redis? | Notes |
|---|---|---|
| Request execution / API calls | ❌ No | All routed directly to target servers by `HttpRequestExecutionService` |
| MySQL queries / caching | ❌ No | No query result cache |
| Session / auth tokens | ❌ No | JWT is stateless; refresh tokens in MySQL |
| Environment variable resolution | ❌ No | Resolved from MySQL on every request |
| Workspace presence | ❌ No | In-memory singleton (`WorkspacePresenceService`) |
| Connection tracking | ❌ No | In-memory singleton (`WorkspaceConnectionTracker`) |
| Activity log | ❌ No | In-memory singleton (`WorkspaceActivityService`) |
| SignalR message bus | ❌ No | In-process SignalR transport (no backplane) |
| Health check (`/health/ready`) | ✅ Yes | `IConnectionMultiplexer.GetDatabase().PingAsync()` |

**Current state: Redis is wired but holds zero application data.** The `IConnectionMultiplexer` singleton is registered and health-checked, but no application code reads or writes Redis. Every service that could benefit from caching (environments, presence) uses in-memory state or direct MySQL queries instead.

**Consequence of Redis downtime today:** `/health/ready` returns `Unhealthy` and load balancers may stop routing to the instance. All API functionality continues normally — no data reads or writes depend on Redis.

---

## 5. Key Naming and TTL Strategy

No keys are written today. The following naming convention should be adopted when Redis is first used:

```
apihub:{env}:{module}:{key}
```

Examples (future):
- `apihub:prod:env:{workspaceId}:{envId}` — cached resolved variable set, TTL 60 s
- `apihub:prod:presence:{workspaceId}` — online user set when backplane added, TTL 24 h
- `apihub:prod:ratelimit:{userId}` — rate limit counter, TTL per window

**Rule:** All future keys must have an explicit TTL. No keys should be permanent unless their eviction is explicitly managed via delete operations.

---

## 6. Cache Invalidation and Fallback Behavior

Since no caching is implemented yet, cache invalidation and fallback are not applicable. The `allkeys-lru` eviction policy is set so that if Redis memory fills for any reason, least-recently-used keys are evicted automatically — a safe fallback.

**When caching is added:**
- Cache misses must always fall back to MySQL.
- Invalidation must trigger on the write path (EF Core `SaveChangesAsync` or via SignalR events).
- Never cache secret variable values — these must always be fetched from the encrypted MySQL column.
- Workspace-scoped cache keys must include `workspaceId` to prevent cross-workspace data leakage.

---

## 7. Persistence Strategy

### Current data classification

| Data | Stored in Redis? | Reconstructable? | Loss consequence |
|---|---|---|---|
| Application data | ❌ | N/A | N/A |
| Presence / connection state | ❌ (in-memory) | ✅ Reconnects restore it | Users see stale presence briefly |
| SignalR backplane messages | ❌ (not yet used) | Partial (in-flight events lost) | Event loss on restart |

### AOF persistence

AOF is enabled (`--appendonly yes`). Since Redis holds no application data today, AOF provides no functional benefit — it only protects future data. Keeping it on is a safe default for when Redis is first used for caching or as a SignalR backplane.

**Production recommendation:** Keep AOF on. For a cache-only Redis, AOF overhead is negligible and recovering a warm cache after a planned restart avoids a cold-cache spike on MySQL. For a SignalR backplane, AOF means in-flight messages survive a Redis restart.

**Do not** enable RDB snapshots (`save` configuration) unless you explicitly need point-in-time Redis backups. AOF alone is sufficient.

---

## 8. Redis Failure Handling

### What happens when Redis goes down

| Path | Redis down behavior | User impact |
|---|---|---|
| Any API request | Unaffected — Redis is not in the request path | None |
| `/health/ready` | Returns `Unhealthy` | Load balancer may route traffic away |
| `/health/live` | Unaffected (liveness check is Redis-agnostic) | None |
| SignalR connections | Unaffected — in-process transport | None |
| Presence | Unaffected — in-memory | None |

### Error logging

Connection events are now logged at appropriate levels (added Step 347):
- `ConnectionFailed` → `LogWarning`
- `ConnectionRestored` → `LogInformation`
- `ErrorMessage` (server-sent errors) → `LogError`

The `RedisHealthCheck` logs `LogError` with the full exception on health check failure.

### Bounded retry

StackExchange.Redis reconnects automatically with exponential backoff (1 s base). There is no infinite retry loop — the multiplexer queues commands during reconnection and fails them with a `RedisConnectionException` if the reconnection window is exceeded. These exceptions will propagate to callers. Currently no callers exist, so this is benign.

---

## 9. SignalR and Presence Architecture

### Current architecture (single-instance)

```
Client A ──── SignalR ────┐
Client B ──── SignalR ────┤  WorkspaceHub (in-process)
Client C ──── SignalR ────┘        │
                                   │
                        WorkspacePresenceService  (in-memory singleton)
                        WorkspaceConnectionTracker (in-memory singleton)
                        WorkspaceActivityService  (in-memory singleton)
```

- **All presence state lives in-memory on the single API instance.**
- Presence does not survive an API restart — all users appear offline until they reconnect.
- Clients reconnect automatically (the web app and desktop app both implement SignalR reconnect with backoff).
- On reconnect, clients re-join their workspace group via `JoinWorkspace`, and `GetOnlineUsers` restores the presence list.

### Scaling constraint

**Horizontal scaling (multiple API replicas) requires:**
1. A Redis SignalR backplane so hub messages are delivered across replicas.
2. Distributed presence state (move `WorkspacePresenceService` to Redis `HSET`/`SADD` with TTL).
3. Distributed connection tracking (move `WorkspaceConnectionTracker` to Redis).

This work is deferred until horizontal scaling is needed. The in-memory design is correct and sufficient for single-instance production.

**Single-instance production requirement is documented in PROJECT_CONTEXT.md rule 13.**

---

## 10. Changes Implemented (Step 347)

| File | Change |
|---|---|
| `Program.cs` | Replaced bare `ConnectionMultiplexer.Connect(string)` with factory using `AbortOnConnectFail=false`, `ConnectTimeout=5000`, `SyncTimeout=5000`, `ExponentialRetry(1000)`, and connection event logging |
| `docker-compose.yml` | Added `--requirepass`, `--maxmemory 128mb`, `--maxmemory-policy allkeys-lru` to Redis command; bound host port to `127.0.0.1`; added password to API's `ConnectionStrings__Redis`; added `env_file: .env` to redis service; updated healthcheck to use `--no-auth-warning` |
| `.env.example` | Added `REDIS_PASSWORD=change_me` |

---

## 11. Remaining Risks

| # | Risk | Severity | Mitigation |
|---|---|---|---|
| 1 | Redis is a single point of failure for `/health/ready` | Low | Redis holds no data; health check impact only. Consider demoting Redis from `ready` to a separate `degraded` check in production. |
| 2 | Redis port still exposed on host in Docker dev | Low | Bound to `127.0.0.1` (loopback only). Remove `ports:` block entirely in production `docker-compose.prod.yml`. |
| 3 | In-memory presence lost on API restart | Low | Clients reconnect automatically and presence is restored within seconds. |
| 4 | `maxmemory 128mb` may be insufficient if SignalR backplane is added | Medium | Re-evaluate when backplane is implemented — pub/sub buffers and key counts increase significantly. |
| 5 | No Redis Sentinel / Cluster for HA | Medium | Acceptable for initial production launch (single-instance). Plan failover strategy before scaling. |
| 6 | `appsettings.json` Redis connection string lacks password | Low | Developers running `dotnet run` locally (not via Docker) must add password to `appsettings.Local.json`. Documented. |
