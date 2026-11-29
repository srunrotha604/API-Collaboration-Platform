import { getSharedDb } from "../../cache/cache.service";

export interface IntegrityCheckResult {
  ok: boolean;
  errors: string[];
  checkedAt: string;
}

export interface DatabaseStatistics {
  pageCount: number;
  pageSize: number;
  freelistCount: number;
  sizeBytes: number;
  tableRowCounts: Record<string, number>;
}

export interface CacheVerificationResult {
  valid: boolean;
  issues: string[];
}

const CACHE_TABLES = [
  "cached_workspaces",
  "cached_collections",
  "cached_folders",
  "cached_requests_list",
  "cached_requests_full",
  "cache_meta",
] as const;

class DataIntegrityService {
  private async db() {
    return getSharedDb();
  }

  async checkDatabaseIntegrity(): Promise<IntegrityCheckResult> {
    const checkedAt = new Date().toISOString();
    try {
      const d = await this.db();
      const rows = await d.select<Array<{ integrity_check: string }>>(
        "PRAGMA integrity_check"
      );
      const errors = rows
        .map((r) => r.integrity_check)
        .filter((v) => v !== "ok");
      return { ok: errors.length === 0, errors, checkedAt };
    } catch (err) {
      return {
        ok: false,
        errors: [
          `Unable to run integrity check: ${err instanceof Error ? err.message : String(err)}`,
        ],
        checkedAt,
      };
    }
  }

  async checkForeignKeys(): Promise<
    Array<{ table: string; rowid: number; parent: string; fkid: number }>
  > {
    try {
      const d = await this.db();
      return d.select<
        Array<{ table: string; rowid: number; parent: string; fkid: number }>
      >("PRAGMA foreign_key_check");
    } catch {
      return [];
    }
  }

  async getDatabaseStatistics(): Promise<DatabaseStatistics> {
    const d = await this.db();
    const [pageCountRows, pageSizeRows, freelistRows] = await Promise.all([
      d.select<Array<{ page_count: number }>>("PRAGMA page_count"),
      d.select<Array<{ page_size: number }>>("PRAGMA page_size"),
      d.select<Array<{ freelist_count: number }>>("PRAGMA freelist_count"),
    ]);

    const pageCount = pageCountRows[0]?.page_count ?? 0;
    const pageSize = pageSizeRows[0]?.page_size ?? 4096;
    const freelistCount = freelistRows[0]?.freelist_count ?? 0;

    const tableRowCounts: Record<string, number> = {};
    for (const table of CACHE_TABLES) {
      try {
        const rows = await d.select<Array<{ count: number }>>(
          `SELECT COUNT(*) as count FROM ${table}`
        );
        tableRowCounts[table] = rows[0]?.count ?? 0;
      } catch {
        tableRowCounts[table] = -1;
      }
    }

    return {
      pageCount,
      pageSize,
      freelistCount,
      sizeBytes: pageCount * pageSize,
      tableRowCounts,
    };
  }

  async repairDatabase(): Promise<{ success: boolean; message: string }> {
    try {
      const d = await this.db();
      await d.execute("VACUUM");
      return { success: true, message: "Database vacuum completed successfully." };
    } catch (err) {
      return {
        success: false,
        message: `Repair failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  async verifyCacheRecords(): Promise<CacheVerificationResult> {
    const issues: string[] = [];
    try {
      const d = await this.db();

      const orphanCollections = await d.select<Array<{ id: string }>>(
        `SELECT c.id FROM cached_collections c
         LEFT JOIN cached_workspaces w ON w.id = c.workspace_id
         WHERE w.id IS NULL`
      );
      if (orphanCollections.length > 0) {
        issues.push(
          `${orphanCollections.length} orphaned collection(s) with no matching workspace.`
        );
      }

      const orphanFolders = await d.select<Array<{ id: string }>>(
        `SELECT f.id FROM cached_folders f
         LEFT JOIN cached_collections c ON c.id = f.collection_id
         WHERE c.id IS NULL`
      );
      if (orphanFolders.length > 0) {
        issues.push(
          `${orphanFolders.length} orphaned folder(s) with no matching collection.`
        );
      }

      const orphanRequests = await d.select<Array<{ id: string }>>(
        `SELECT r.id FROM cached_requests_list r
         LEFT JOIN cached_collections c ON c.id = r.collection_id
         WHERE c.id IS NULL`
      );
      if (orphanRequests.length > 0) {
        issues.push(
          `${orphanRequests.length} orphaned request list item(s) with no matching collection.`
        );
      }

      const badWorkspaces = await d.select<Array<{ id: string }>>(
        `SELECT id FROM cached_workspaces WHERE name IS NULL OR name = '' OR user_id IS NULL OR user_id = ''`
      );
      if (badWorkspaces.length > 0) {
        issues.push(
          `${badWorkspaces.length} workspace record(s) with missing required fields.`
        );
      }
    } catch (err) {
      issues.push(
        `Cache verification error: ${err instanceof Error ? err.message : String(err)}`
      );
    }

    return { valid: issues.length === 0, issues };
  }

  async getLastSuccessfulBackup(): Promise<{ at: string; path: string } | null> {
    try {
      const d = await this.db();
      const rows = await d.select<Array<{ value: string }>>(
        `SELECT value FROM cache_meta WHERE key = 'last_backup_at' AND user_id = '__system__'`
      );
      if (!rows[0]?.value) return null;
      return JSON.parse(rows[0].value) as { at: string; path: string };
    } catch {
      return null;
    }
  }

  async recordSuccessfulBackup(backupPath: string): Promise<void> {
    try {
      const d = await this.db();
      const value = JSON.stringify({ at: new Date().toISOString(), path: backupPath });
      await d.execute(
        `INSERT INTO cache_meta (key, user_id, value) VALUES ('last_backup_at', '__system__', $1)
         ON CONFLICT(key, user_id) DO UPDATE SET value = excluded.value`,
        [value]
      );
    } catch { /* non-critical */ }
  }

  async recordIntegrityCheck(result: IntegrityCheckResult): Promise<void> {
    try {
      const d = await this.db();
      const value = JSON.stringify(result);
      await d.execute(
        `INSERT INTO cache_meta (key, user_id, value) VALUES ('last_integrity_check', '__system__', $1)
         ON CONFLICT(key, user_id) DO UPDATE SET value = excluded.value`,
        [value]
      );
    } catch { /* non-critical */ }
  }

  async getLastIntegrityCheck(): Promise<IntegrityCheckResult | null> {
    try {
      const d = await this.db();
      const rows = await d.select<Array<{ value: string }>>(
        `SELECT value FROM cache_meta WHERE key = 'last_integrity_check' AND user_id = '__system__'`
      );
      if (!rows[0]?.value) return null;
      return JSON.parse(rows[0].value) as IntegrityCheckResult;
    } catch {
      return null;
    }
  }
}

export const dataIntegrityService = new DataIntegrityService();
