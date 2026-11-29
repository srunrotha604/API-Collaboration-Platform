import Database from "@tauri-apps/plugin-sql";

const DB_PATH = "sqlite:apihub_cache.db";
let _db: Database | null = null;

// Single shared connection for the entire app. WAL mode allows concurrent
// readers during writes; busy_timeout retries for up to 5 s before giving up
// instead of immediately returning SQLITE_BUSY.
async function db(): Promise<Database> {
  if (!_db) {
    _db = await Database.load(DB_PATH);
    await _db.execute("PRAGMA journal_mode=WAL");
    await _db.execute("PRAGMA busy_timeout=5000");
  }
  return _db;
}

/** Shared database accessor for services that must not open their own connection. */
export async function getSharedDb(): Promise<Database> {
  return db();
}

// ── Workspaces ────────────────────────────────────────────────────────────────

export async function upsertWorkspace(
  userId: string,
  w: { id: string; name: string; slug: string; ownerId: string; createdAt: string },
): Promise<void> {
  const d = await db();
  const now = new Date().toISOString();
  await d.execute(
    `INSERT INTO cached_workspaces (id, user_id, name, slug, owner_id, created_at, synced_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, slug = excluded.slug,
       owner_id = excluded.owner_id, synced_at = excluded.synced_at`,
    [w.id, userId, w.name, w.slug, w.ownerId, w.createdAt, now],
  );
}

export async function getWorkspaces(userId: string): Promise<Array<{ id: string; name: string; slug: string; ownerId: string; createdAt: string; syncedAt: string }>> {
  const d = await db();
  return d.select(
    `SELECT id, name, slug, owner_id as ownerId, created_at as createdAt, synced_at as syncedAt
     FROM cached_workspaces WHERE user_id = $1 ORDER BY created_at`,
    [userId],
  );
}

// ── Collections ───────────────────────────────────────────────────────────────

export async function upsertCollection(
  userId: string,
  c: { id: string; workspaceId: string; name: string; description: string | null },
): Promise<void> {
  const d = await db();
  const now = new Date().toISOString();
  await d.execute(
    `INSERT INTO cached_collections (id, user_id, workspace_id, name, description, synced_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, description = excluded.description, synced_at = excluded.synced_at`,
    [c.id, userId, c.workspaceId, c.name, c.description ?? null, now],
  );
}

export async function getCollections(userId: string, workspaceId: string): Promise<Array<{ id: string; workspaceId: string; name: string; description: string | null; syncedAt: string }>> {
  const d = await db();
  return d.select(
    `SELECT id, workspace_id as workspaceId, name, description, synced_at as syncedAt
     FROM cached_collections WHERE user_id = $1 AND workspace_id = $2`,
    [userId, workspaceId],
  );
}

// ── Folders ───────────────────────────────────────────────────────────────────

export async function upsertFolder(
  userId: string,
  workspaceId: string,
  f: { id: string; collectionId: string; parentFolderId: string | null; name: string; description: string | null },
): Promise<void> {
  const d = await db();
  const now = new Date().toISOString();
  await d.execute(
    `INSERT INTO cached_folders (id, user_id, workspace_id, collection_id, parent_folder_id, name, description, synced_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, description = excluded.description,
       parent_folder_id = excluded.parent_folder_id, synced_at = excluded.synced_at`,
    [f.id, userId, workspaceId, f.collectionId, f.parentFolderId ?? null, f.name, f.description ?? null, now],
  );
}

export async function getFolders(userId: string, workspaceId: string, collectionId: string): Promise<Array<{ id: string; collectionId: string; parentFolderId: string | null; name: string; description: string | null; syncedAt: string }>> {
  const d = await db();
  return d.select(
    `SELECT id, collection_id as collectionId, parent_folder_id as parentFolderId,
            name, description, synced_at as syncedAt
     FROM cached_folders WHERE user_id = $1 AND workspace_id = $2 AND collection_id = $3`,
    [userId, workspaceId, collectionId],
  );
}

// ── Request list items ────────────────────────────────────────────────────────

export async function upsertRequestListItem(
  userId: string,
  workspaceId: string,
  r: { id: string; collectionId: string; folderId: string | null; name: string; method: string; url: string; updatedAt: string },
): Promise<void> {
  const d = await db();
  const now = new Date().toISOString();
  await d.execute(
    `INSERT INTO cached_requests_list (id, user_id, workspace_id, collection_id, folder_id, name, method, url, updated_at, synced_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name, method = excluded.method, url = excluded.url,
       updated_at = excluded.updated_at, folder_id = excluded.folder_id, synced_at = excluded.synced_at`,
    [r.id, userId, workspaceId, r.collectionId, r.folderId ?? null, r.name, r.method, r.url, r.updatedAt, now],
  );
}

export async function getRequestListItems(
  userId: string,
  workspaceId: string,
  collectionId: string,
  folderId: string | null,
): Promise<Array<{ id: string; collectionId: string; folderId: string | null; name: string; method: string; url: string; updatedAt: string }>> {
  const d = await db();
  if (folderId === null) {
    return d.select(
      `SELECT id, collection_id as collectionId, folder_id as folderId, name, method, url, updated_at as updatedAt
       FROM cached_requests_list
       WHERE user_id = $1 AND workspace_id = $2 AND collection_id = $3 AND folder_id IS NULL`,
      [userId, workspaceId, collectionId],
    );
  }
  return d.select(
    `SELECT id, collection_id as collectionId, folder_id as folderId, name, method, url, updated_at as updatedAt
     FROM cached_requests_list
     WHERE user_id = $1 AND workspace_id = $2 AND collection_id = $3 AND folder_id = $4`,
    [userId, workspaceId, collectionId, folderId],
  );
}

// ── Full request ──────────────────────────────────────────────────────────────

export async function upsertFullRequest(
  userId: string,
  workspaceId: string,
  request: { id: string; collectionId: string; folderId: string | null } & Record<string, unknown>,
): Promise<void> {
  const d = await db();
  const now = new Date().toISOString();
  await d.execute(
    `INSERT INTO cached_requests_full (id, user_id, workspace_id, collection_id, folder_id, data, synced_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT(id) DO UPDATE SET
       data = excluded.data, folder_id = excluded.folder_id,
       collection_id = excluded.collection_id, synced_at = excluded.synced_at`,
    [request.id, userId, workspaceId, request.collectionId, request.folderId ?? null, JSON.stringify(request), now],
  );
}

export async function getFullRequest(
  userId: string,
  workspaceId: string,
  requestId: string,
): Promise<{ data: string } | null> {
  const d = await db();
  const rows = await d.select<Array<{ data: string }>>(
    `SELECT data FROM cached_requests_full
     WHERE user_id = $1 AND workspace_id = $2 AND id = $3`,
    [userId, workspaceId, requestId],
  );
  return rows[0] ?? null;
}

// ── Cache metadata ────────────────────────────────────────────────────────────

export async function setCacheMeta(userId: string, key: string, value: string): Promise<void> {
  const d = await db();
  await d.execute(
    `INSERT INTO cache_meta (key, user_id, value) VALUES ($1, $2, $3)
     ON CONFLICT(key, user_id) DO UPDATE SET value = excluded.value`,
    [key, userId, value],
  );
}

export async function getCacheMeta(userId: string, key: string): Promise<string | null> {
  const d = await db();
  const rows = await d.select<Array<{ value: string }>>(
    `SELECT value FROM cache_meta WHERE key = $1 AND user_id = $2`,
    [key, userId],
  );
  return rows[0]?.value ?? null;
}

// ── Prune stale records ───────────────────────────────────────────────────────

export async function deleteCollectionsNotIn(userId: string, workspaceId: string, ids: string[]): Promise<void> {
  const d = await db();
  if (ids.length === 0) {
    await d.execute(`DELETE FROM cached_collections WHERE user_id = $1 AND workspace_id = $2`, [userId, workspaceId]);
    return;
  }
  const placeholders = ids.map((_, i) => `$${i + 3}`).join(", ");
  await d.execute(
    `DELETE FROM cached_collections WHERE user_id = $1 AND workspace_id = $2 AND id NOT IN (${placeholders})`,
    [userId, workspaceId, ...ids],
  );
}

export async function deleteFoldersNotIn(userId: string, workspaceId: string, collectionId: string, ids: string[]): Promise<void> {
  const d = await db();
  if (ids.length === 0) {
    await d.execute(
      `DELETE FROM cached_folders WHERE user_id = $1 AND workspace_id = $2 AND collection_id = $3`,
      [userId, workspaceId, collectionId],
    );
    return;
  }
  const placeholders = ids.map((_, i) => `$${i + 4}`).join(", ");
  await d.execute(
    `DELETE FROM cached_folders WHERE user_id = $1 AND workspace_id = $2 AND collection_id = $3 AND id NOT IN (${placeholders})`,
    [userId, workspaceId, collectionId, ...ids],
  );
}

// ── Transactions ─────────────────────────────────────────────────────────────

export async function runInTransaction(fn: () => Promise<void>): Promise<void> {
  const d = await db();
  await d.execute("BEGIN TRANSACTION");
  try {
    await fn();
    await d.execute("COMMIT");
  } catch (err) {
    try { await d.execute("ROLLBACK"); } catch { /* ignore rollback errors */ }
    throw err;
  }
}

// ── Database lifecycle ────────────────────────────────────────────────────────

export async function closeDatabase(): Promise<void> {
  if (_db) {
    try { await _db.close(); } catch { /* ignore close errors */ }
    _db = null;
  }
}

// ── Clear user cache on logout ────────────────────────────────────────────────

export async function clearUserCache(userId: string): Promise<void> {
  const d = await db();
  await d.execute(`DELETE FROM cached_workspaces WHERE user_id = $1`, [userId]);
  await d.execute(`DELETE FROM cached_collections WHERE user_id = $1`, [userId]);
  await d.execute(`DELETE FROM cached_folders WHERE user_id = $1`, [userId]);
  await d.execute(`DELETE FROM cached_requests_list WHERE user_id = $1`, [userId]);
  await d.execute(`DELETE FROM cached_requests_full WHERE user_id = $1`, [userId]);
  await d.execute(`DELETE FROM cache_meta WHERE user_id = $1`, [userId]);
}
