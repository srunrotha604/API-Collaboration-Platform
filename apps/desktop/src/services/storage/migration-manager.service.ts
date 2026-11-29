import { getSharedDb } from "../../cache/cache.service";

export interface MigrationDefinition {
  version: number;
  description: string;
  up: (db: Awaited<ReturnType<typeof getSharedDb>>) => Promise<void>;
}

export interface MigrationResult {
  applied: number[];
  errors: string[];
}

export interface SchemaValidationResult {
  valid: boolean;
  issues: string[];
}

// Rust plugin (tauri-plugin-sql) created schema versions 1 and 2.
// JS-managed migrations start from version 3 onwards.
const RUST_BASELINE_VERSION = 2;

const REQUIRED_TABLES = [
  "cached_workspaces",
  "cached_collections",
  "cached_folders",
  "cached_requests_list",
  "cached_requests_full",
  "cache_meta",
] as const;

// Register future JS-side migrations here in ascending version order.
const JS_MIGRATIONS: MigrationDefinition[] = [];

class MigrationManager {
  async getCurrentSchemaVersion(): Promise<number> {
    try {
      const db = await getSharedDb();
      const rows = await db.select<Array<{ value: string }>>(
        `SELECT value FROM cache_meta WHERE key = 'schema_version' AND user_id = '__system__'`
      );
      if (!rows[0]?.value) return 0;
      return parseInt(rows[0].value, 10) || 0;
    } catch {
      return 0;
    }
  }

  async getPendingMigrations(): Promise<MigrationDefinition[]> {
    const current = await this.getCurrentSchemaVersion();
    return JS_MIGRATIONS.filter((m) => m.version > current);
  }

  async applyMigrations(): Promise<MigrationResult> {
    const pending = await this.getPendingMigrations();
    const applied: number[] = [];
    const errors: string[] = [];

    for (const migration of pending) {
      try {
        const db = await getSharedDb();
        await db.execute("BEGIN TRANSACTION");
        try {
          await migration.up(db);
          await this._writeSchemaVersion(migration.version, migration.description);
          await db.execute("COMMIT");
          applied.push(migration.version);
        } catch (err) {
          try { await db.execute("ROLLBACK"); } catch { /* ignore */ }
          throw err;
        }
      } catch (err) {
        errors.push(
          `Migration ${migration.version} (${migration.description}): ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        break; // Stop on first failure — don't apply dependent migrations
      }
    }

    return { applied, errors };
  }

  async recordMigration(version: number, description: string): Promise<void> {
    await this._writeSchemaVersion(version, description);
  }

  async validateMigrationState(): Promise<SchemaValidationResult> {
    const issues: string[] = [];
    try {
      const db = await getSharedDb();
      for (const table of REQUIRED_TABLES) {
        const rows = await db.select<Array<{ name: string }>>(
          `SELECT name FROM sqlite_master WHERE type='table' AND name=$1`,
          [table]
        );
        if (rows.length === 0) {
          issues.push(`Required table missing: ${table}`);
        }
      }
    } catch (err) {
      issues.push(
        `Schema validation error: ${err instanceof Error ? err.message : String(err)}`
      );
    }
    return { valid: issues.length === 0, issues };
  }

  // Call once at startup. Records the Rust baseline on a fresh DB, then
  // applies any pending JS-side migrations.
  async ensureReady(): Promise<void> {
    const current = await this.getCurrentSchemaVersion();
    if (current === 0) {
      // Fresh DB — Rust already applied migrations 1 and 2. Record the baseline.
      try {
        const db = await getSharedDb();
        await db.execute(
          `INSERT INTO cache_meta (key, user_id, value)
           VALUES ('schema_version', '__system__', $1)
           ON CONFLICT(key, user_id) DO UPDATE SET value = excluded.value`,
          [String(RUST_BASELINE_VERSION)]
        );
      } catch { /* non-critical */ }
    } else {
      await this.applyMigrations();
    }
  }

  private async _writeSchemaVersion(version: number, description: string): Promise<void> {
    const db = await getSharedDb();
    await db.execute(
      `INSERT INTO cache_meta (key, user_id, value)
       VALUES ('schema_version', '__system__', $1)
       ON CONFLICT(key, user_id) DO UPDATE SET value = excluded.value`,
      [String(version)]
    );
    const historyKey = `migration_${version}`;
    const historyValue = JSON.stringify({
      version,
      description,
      appliedAt: new Date().toISOString(),
    });
    await db.execute(
      `INSERT INTO cache_meta (key, user_id, value)
       VALUES ($1, '__system__', $2)
       ON CONFLICT(key, user_id) DO UPDATE SET value = excluded.value`,
      [historyKey, historyValue]
    );
  }
}

export const migrationManager = new MigrationManager();
