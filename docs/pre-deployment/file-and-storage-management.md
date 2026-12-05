# File and Storage Management

> Step 355 — Pre-Deployment Readiness  
> Last updated: 2026-12-05

---

## 1. Storage Configuration

### Volume layout

| Volume | Mount point | Purpose |
|---|---|---|
| `apihub_request_files` | `/app/data/request-files` | Binary files attached to API requests |
| `apihub_dataprotection` | `/app/data-protection-keys` | ASP.NET Data Protection key ring |

Both volumes are named Docker volumes defined in `docker-compose.yml`. Named volumes survive container recreation and image upgrades — stopping and removing the `apihub-api` container does not touch the volume data.

### Path configuration

`FileStorage__RootPath` is passed as an environment variable in `docker-compose.yml`:

```
FileStorage__RootPath: /app/data/request-files
```

`ApiRequestFileStorageService` and `ApiRequestFileReader` both read this key from `IConfiguration["FileStorage:RootPath"]`. If the variable is absent (local development without Docker), both fall back to `App_Data/request-files` relative to `AppContext.BaseDirectory` — inside the binary output directory. The fallback is acceptable for local development; the env var must be set in every deployment environment.

### Storage location is outside the writable layer

The Docker volume is mounted before the container's own filesystem is written to. Files written to `/app/data/request-files` go to the volume, not to the container's overlay filesystem. The API container itself is stateless and can be replaced without file loss.

---

## 2. File Security

### Upload authorization

`ApiRequestFileStorageService.UploadAsync` calls `WorkspaceAuthorizationService.CanManageMembersAsync` before touching the filesystem. Only workspace Owners and Admins can upload files. The request and collection ownership are verified against the provided `workspaceId` and `collectionId` before writing.

### Storage key design prevents path injection

Uploaded files are stored under a key generated as `Guid.NewGuid().ToString("N")` — a 32-character lowercase hex string with no directory separators and no relationship to any user-supplied input. The original filename is stored only as metadata in the `api_request_files` database table and is never used to construct a filesystem path.

### Path traversal protection

Both `ApiRequestFileStorageService` and `ApiRequestFileReader` apply the same guard before every filesystem access:

```csharp
var storagePath = Path.GetFullPath(Path.Combine(storageDirectory, key));
if (!storagePath.StartsWith(storageDirectory + Path.DirectorySeparatorChar, StringComparison.Ordinal))
    // reject
```

`Path.GetFullPath` resolves `..` sequences and symlinks before the prefix check, so a crafted key cannot escape the storage root.

### Filename sanitization

`Path.GetFileName(file.FileName)` strips any directory component from the client-supplied filename. The result is capped at 255 characters. Because the filename is stored only as human-readable metadata and never used in storage path construction, there is no injection risk from the filename field.

### File-size limit

`MaxFileSize = 10 * 1024 * 1024` (10 MiB) is enforced at the start of `UploadAsync`, before any I/O. Oversized uploads are rejected with `ArgumentException` before a file is written or a database record is created. This limit is separate from the Kestrel 25 MiB body limit set in Step 349.

### MIME type policy

No MIME type allowlist is enforced. This is acceptable for the current use case: uploaded files are used exclusively as request body content for outbound HTTP execution (the `binary` body type), not served for user download. If a file download endpoint is added in the future, a MIME type allowlist and content-type validation should be added at that point.

### Sensitive content is not logged

`ApiRequestFileStorageService` logs only storage key and exception details on delete failures. No file content, filenames in a context that could reveal secrets, or upload metadata beyond the storage key is included in log output.

---

## 3. File Lifecycle and Reliability

### Deletion coverage

Physical file cleanup is wired into every deletion path that removes `ApiRequest` records:

| Trigger | Service | Pattern |
|---|---|---|
| Single request delete | `ApiRequestService.DeleteAsync` | `GetStorageKeysForRequestsAsync([requestId])` before `SaveChanges`; `DeletePhysicalFiles` after |
| Folder delete (recursive) | `CollectionFolderService.DeleteAsync` | Collects descendant folder IDs; queries all request IDs in those folders; `GetStorageKeysForRequestsAsync`; `SaveChanges`; `DeletePhysicalFiles` |
| Collection delete | `CollectionService.DeleteAsync` | Queries all request IDs in the collection; `GetStorageKeysForRequestsAsync`; `SaveChanges`; `DeletePhysicalFiles` |

The pattern is consistent: storage keys are loaded from the database **before** `SaveChanges` cascades the `api_request_files` rows, then physical files are deleted **after** the database transaction commits. This avoids a window where files exist without DB records.

### Upload failure rollback

If any exception occurs during or after the file write but before `db.SaveChangesAsync`, the catch block in `UploadAsync` deletes the partially written file from disk. No orphan file is left if the database insert fails.

### Best-effort physical deletion

`DeletePhysicalFiles` logs a `Warning` on any `Exception` but does not rethrow. This is correct: a filesystem error during deletion must not roll back a committed database delete. The trade-off is that physical files may be orphaned if the delete fails (e.g., a transient disk I/O error). No retry queue or periodic reconciliation scan exists.

### File integrity check

`ApiRequestFileReader.ReadAsync` verifies that the byte count of the file read from disk matches `SizeBytes` stored in the database. A mismatch throws `InvalidOperationException`, preventing a corrupt or truncated file from being sent as a request body.

### No individual file delete endpoint

There is no HTTP endpoint to delete a single uploaded file independently. Files are removed only when their associated request, folder, or collection is deleted. This simplifies the authorization model and ensures files are not left without a parent record.

---

## 4. Persistence and Recovery

### Container recreation

The `apihub_request_files` Docker volume is not coupled to the container lifecycle. Recreating the `apihub-api` container (`docker compose up --force-recreate api`) preserves all uploaded files.

### Backup coverage

`apihub_request_files` is classified as **Critical** in the Step 351 backup strategy. The recommended backup method:

```bash
docker run --rm \
  -v apihub_request_files:/data:ro \
  -v /path/to/backup:/backup \
  alpine \
  tar czf /backup/apihub_request_files_$(date +%Y%m%d_%H%M%S).tar.gz -C /data .
```

Backups must be taken at the same scheduled time as the MySQL dump. Because `api_request_files` database rows reference storage keys, a MySQL backup and a files backup taken at different times can be inconsistent:
- A MySQL backup that is newer than the files backup may reference files that are not yet in the files backup.
- A files backup that is newer than the MySQL backup may contain files whose DB records were deleted.

**Recommendation:** take both backups in a coordinated window (stop writes or take snapshots within the same minute).

---

## 5. Remaining Issues

| # | Issue | Severity | Resolution |
|---|---|---|---|
| 1 | Dockerfile runs as root — no `USER` directive | Low | Add `RUN adduser --disabled-password --gecos "" appuser && chown -R appuser /app` and `USER appuser` before `ENTRYPOINT`. Volume permissions must match the new UID. |
| 2 | No orphan file reconciliation | Low | A periodic admin tool or script that cross-references `api_request_files.storage_key` rows against files on disk would detect and remove orphans left by failed `DeletePhysicalFiles` calls. Not required for initial production launch. |
| 3 | Coordinated backup window not automated | Low | The backup scripts in Step 351 do not enforce a coordinated snapshot. Document the dependency and add it to the operations runbook. |

Issue 1 (Dockerfile root) is addressed below.

---

## 6. Dockerfile Non-Root User Fix

`backend/src/ApiHub.Api/Dockerfile` currently runs as root. The aspnet base image ships an `app` user; using it requires a volume permission step:

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY *.csproj .
RUN dotnet restore
COPY . .
RUN dotnet publish -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

RUN mkdir -p /app/data/request-files /app/data-protection-keys \
    && chown -R app:app /app/data

USER app

EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["dotnet", "ApiHub.Api.dll"]
```

The Docker named volumes are owned by root when first created. The `chown` in the image applies to the mount-point directories inside the image layer, not the volume contents. On first container start the volume is empty and Docker copies the directory ownership from the image. This means the `app` user (UID 1654 in the aspnet image) will own newly written files. Existing production volumes may need `docker run --rm -v apihub_request_files:/data alpine chown -R 1654:1654 /data` before switching to the non-root image.

---

## 7. Build Verification

```bash
cd backend/src/ApiHub.Api
dotnet build
```

No new code changes were required for this step. The existing implementation satisfies all storage, security, and lifecycle requirements. The Dockerfile non-root change is documented as a recommended improvement but not applied in this step to avoid breaking an in-progress deployment without a volume permission migration.
