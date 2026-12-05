# Backup and Recovery Strategy

> Step 351 — Pre-Deployment Readiness  
> Last updated: 2026-12-05

---

## 1. Recovery Targets

| Target | Value | Rationale |
|---|---|---|
| **RPO** (Recovery Point Objective) | 24 hours | Daily full backups; at most one day of data is lost on a worst-case failure |
| **RTO** (Recovery Time Objective) | 4 hours | Covers restore from off-host storage, volume provisioning, container restart, and EF Core migration replay |

These targets assume a single-server deployment. Horizontal scaling or a managed database would allow tighter targets.

---

## 2. Resource Inventory and Backup Priority

| Resource | Docker Volume | Priority | Reason |
|---|---|---|---|
| MySQL database | `mysql_data` | **Critical** | All application data — users, workspaces, collections, requests, history, environments. Total data loss without this. |
| ASP.NET Data Protection keys | `apihub_dataprotection` | **Critical** | Required to decrypt environment secret variables stored in MySQL. Loss makes all encrypted secrets permanently unreadable, forcing users to re-enter every secret variable. Also forces re-authentication for all users (session tokens signed with these keys become invalid). |
| Request file attachments | `apihub_request_files` | **Critical** | Binary files attached to API requests. Not stored in MySQL. Loss breaks file download for all existing attachments. |
| Redis cache | `redis_data` | **Conditional** | Redis is currently infrastructure-ready but stores no application data — only SignalR backplane (unused) and presence state (in-memory, not persisted). Backup is **not required** until Redis begins storing reconstructable data. Re-evaluate if a Redis SignalR backplane or session store is added. |
| Production secrets and config | Environment variables / `.env` / `appsettings.Local.json` | **Critical** | JWT signing key, DB password, Redis password, SMTP credentials. Loss requires rotating all credentials and redeploying. Stored separately from Docker volumes. |

---

## 3. Backup Scope and Methods

### 3.1 MySQL (`mysql_data`)

**Method:** `mysqldump` logical backup piped through `gzip`.

```bash
mysqldump \
  --single-transaction \
  --routines \
  --triggers \
  --all-databases \
  -h 127.0.0.1 -P 3307 \
  -u root -p"${MYSQL_ROOT_PASSWORD}" \
  | gzip > apihub_mysql_$(date +%Y%m%d_%H%M%S).sql.gz
```

- `--single-transaction` takes a consistent InnoDB snapshot without locking writes.
- Target a compressed dump rather than raw volume snapshot for portability and ease of selective restore.
- Estimated dump size: depends on data volume; compression typically achieves 5–10× reduction on JSON-heavy rows.

**Alternative for large databases:** `mydumper` for parallel export, or a volume-level snapshot if the host supports it (requires brief container stop for consistency).

### 3.2 ASP.NET Data Protection Keys (`apihub_dataprotection`)

**Method:** Copy the volume's contents to a tar archive.

```bash
docker run --rm \
  -v apihub_dataprotection:/data:ro \
  -v /backup:/out \
  alpine \
  tar czf /out/apihub_dataprotection_$(date +%Y%m%d_%H%M%S).tar.gz -C /data .
```

The keys directory is small (< 1 MiB). Back it up at the same cadence as MySQL so the two are always a matching pair — a MySQL backup is not restorable without the Data Protection keys that were active when secrets were encrypted.

**Critical pairing rule:** Tag the Data Protection backup with the same timestamp as the corresponding MySQL dump. When restoring MySQL to a point in time, restore Data Protection keys from the same backup set.

### 3.3 Request Files (`apihub_request_files`)

**Method:** Copy the volume's contents to a tar archive.

```bash
docker run --rm \
  -v apihub_request_files:/data:ro \
  -v /backup:/out \
  alpine \
  tar czf /out/apihub_request_files_$(date +%Y%m%d_%H%M%S).tar.gz -C /data .
```

File attachments can grow large. Incremental backups (rsync or snapshot-based) should replace full tar archives once total attachment storage exceeds ~10 GiB.

### 3.4 Production Secrets and Configuration

**Method:** Store secrets in a secrets manager (e.g., AWS Secrets Manager, HashiCorp Vault, or Doppler). The secrets manager provides its own versioning and backup. If using a flat `.env` file on the host, encrypt it with GPG and store the ciphertext in a separate secure location from the host.

Never store plaintext secrets alongside backup archives.

---

## 4. Retention Policy

| Backup type | Retention |
|---|---|
| Daily backups | 7 days |
| Weekly backups (Sunday full) | 4 weeks |
| Pre-upgrade / pre-migration snapshots | 90 days (or until the upgrade is confirmed stable) |
| Monthly backups (optional — first of month) | 3 months |

- Daily and weekly backups apply to all three critical volumes and must be taken as a coordinated set (same point in time).
- Pre-upgrade snapshots are taken immediately before any `dotnet ef database update`, container image upgrade, or infrastructure change that modifies persistent data.

---

## 5. Off-Host Storage

Backups must be stored on a separate host from the production server. A single-host backup (same machine) does not protect against disk failure, ransomware, or accidental `docker volume rm`.

| Destination option | Notes |
|---|---|
| Object storage (S3, GCS, R2, B2) | Preferred. Low cost, versioning, lifecycle policies for automatic expiry. Use a write-only IAM key for the backup job — the production server cannot delete backups. |
| Secondary VPS / NAS | Acceptable. Use SSH + rsync or rclone. Requires managing a second machine. |
| Local NAS only | Not sufficient alone — no geographic redundancy. Acceptable as a secondary copy. |

**Minimum:** one off-host copy. **Recommended:** two copies in different geographic regions (3-2-1 rule: 3 copies, 2 media, 1 off-site).

---

## 6. Encryption

All backup archives must be encrypted before or during transfer to off-host storage.

| Mechanism | When to use |
|---|---|
| Object storage server-side encryption (SSE-S3 / SSE-KMS) | Encrypt at rest automatically in S3/GCS. Keys managed by the storage provider. |
| Client-side GPG encryption (`gpg --symmetric` or public-key) | Use when the storage provider is not trusted for key management, or as a second layer. |
| rclone `--crypt` remote | Transparent client-side encryption on any rclone-supported backend. |

The backup job's encryption key must be stored separately from the backup archives (e.g., in the secrets manager, or printed and stored physically for a last-resort recovery).

**Note on Data Protection keys:** These are already the encryption material for MySQL secret variable values. The backup of this volume must itself be encrypted — a plaintext off-host copy of the Data Protection key ring partially undermines the encryption-at-rest guarantee for secret variables.

---

## 7. Pre-Upgrade / Pre-Migration Procedure

Before any of the following, take a full coordinated backup of all three critical volumes and tag it with the deployment identifier:

1. `dotnet ef database update` (EF Core migration run)
2. MySQL version upgrade
3. Container image rebuild with schema-altering code changes
4. Any infrastructure change that modifies persistent storage configuration

Retain pre-upgrade backups for at least 90 days (or until the deployment is confirmed stable and no rollback is expected).

---

## 8. Recovery Procedure (Overview)

A detailed runbook belongs in an operational handbook, but the high-level restore sequence is:

1. **Stop the API container** to prevent partial writes during restore.
2. **Restore MySQL** — decompress and pipe the dump into `mysql`:
   ```bash
   gunzip -c apihub_mysql_<timestamp>.sql.gz | mysql -h 127.0.0.1 -P 3307 -u root -p
   ```
3. **Restore Data Protection keys** — from the matching backup set:
   ```bash
   docker run --rm -v apihub_dataprotection:/data -v /backup:/in alpine \
     tar xzf /in/apihub_dataprotection_<timestamp>.tar.gz -C /data
   ```
4. **Restore request files** — from the matching backup set:
   ```bash
   docker run --rm -v apihub_request_files:/data -v /backup:/in alpine \
     tar xzf /in/apihub_request_files_<timestamp>.tar.gz -C /data
   ```
5. **Verify Data Protection key compatibility** — start the API and confirm environment secret variables resolve correctly. If decryption fails (key mismatch), restore from an older MySQL backup that predates the key rotation.
6. **Run EF Core migrations** if the restore target is behind the current schema version:
   ```bash
   cd backend/src/ApiHub.Api && dotnet ef database update
   ```
7. **Restart the API container** and confirm health checks pass.

RTO budget breakdown:
| Step | Estimated time |
|---|---|
| Download backup from off-host storage | 30–60 min (network-dependent) |
| MySQL restore | 15–60 min (data size) |
| Data Protection + file restore | 5–10 min |
| Container restart + health check | 5 min |
| Smoke test | 15–30 min |
| **Total** | **~70–155 min — within 4-hour RTO** |

---

## 9. Redis Backup Decision

Redis currently stores no durable application state:
- SignalR backplane: not yet wired up (in-memory presence only)
- Presence data: in-memory singleton, lost on API restart regardless
- No session store, job queue, or rate-limit counters persisted to Redis

**Current decision: Redis backup is not required.** The `redis_data` volume holds only AOF/RDB files for the in-memory presence state, which is reconstructed from SignalR reconnect events on API startup.

**Re-evaluate this decision before launch if:**
- A Redis SignalR backplane is added (presence and connection state becomes durable)
- Rate-limit counters are persisted across restarts
- Any session, job queue, or cache data is stored that cannot be reconstructed from MySQL

---

## 10. What Is NOT Covered by This Document

| Item | Notes |
|---|---|
| Automated backup scheduling | To be implemented in Step 352. |
| Monitoring and alerting on backup failure | Required before launch; to be added with backup automation. |
| Backup restoration testing / fire drills | Must be scheduled quarterly after launch. |
| Point-in-time recovery (PITR) | MySQL binary logging is not enabled. PITR is not available. Daily snapshots are the granularity. Enable `binlog` if PITR becomes a requirement (tighten RPO to minutes). |
| Database replication / standby | Out of scope for single-server initial deployment. Required for HA. |
| Desktop SQLite cache backup | The desktop `apihub_cache.db` is a read-through cache. Its built-in `VACUUM INTO` backup (Step 309) is sufficient; the server is the source of truth. |
