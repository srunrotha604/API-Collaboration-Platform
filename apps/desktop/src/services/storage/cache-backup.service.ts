import Database from "@tauri-apps/plugin-sql";
import { invoke } from "@tauri-apps/api/core";
import { closeDatabase, getSharedDb } from "../../cache/cache.service";
import { dataIntegrityService } from "./data-integrity.service";

const DB_FILENAME = "apihub_cache.db";
const BACKUP_DIR_NAME = "apihub_backups";
const BACKUP_EXT = "db";
const DEFAULT_MAX_BACKUPS = 5;

export interface BackupFile {
  name: string;
  path: string;
  sizeBytes: number;
  createdAt: string;
}

interface RustFileInfo {
  name: string;
  path: string;
  size_bytes: number;
  modified_secs: number;
}

function toBackupFile(info: RustFileInfo): BackupFile {
  return {
    name: info.name,
    path: info.path,
    sizeBytes: info.size_bytes,
    createdAt: new Date(info.modified_secs * 1000).toISOString(),
  };
}

function pathJoin(base: string, segment: string): string {
  const sep = base.includes("\\") ? "\\" : "/";
  return base.endsWith(sep) ? `${base}${segment}` : `${base}${sep}${segment}`;
}

class CacheBackupService {
  private async appDataDir(): Promise<string> {
    return invoke<string>("get_app_data_dir");
  }

  private async backupDir(): Promise<string> {
    return pathJoin(await this.appDataDir(), BACKUP_DIR_NAME);
  }

  private async mainDbPath(): Promise<string> {
    return pathJoin(await this.appDataDir(), DB_FILENAME);
  }

  async createBackup(): Promise<BackupFile> {
    const dir = await this.backupDir();
    await invoke<void>("ensure_dir", { path: dir });

    const ts = new Date()
      .toISOString()
      .replace(/[:.]/g, "-")
      .replace("T", "_")
      .slice(0, 19);
    const backupPath = pathJoin(dir, `apihub_cache_${ts}.db`);

    // VACUUM INTO creates a consistent, clean copy of the live database.
    // Uses the shared connection — opening a second connection while a
    // transaction is in progress would cause SQLITE_BUSY.
    const d = await getSharedDb();
    // Escape single quotes in the path for the SQL literal.
    const safePath = backupPath.replace(/'/g, "''");
    await d.execute(`VACUUM INTO '${safePath}'`);

    // Verify the backup before recording it.
    const verify = await this.verifyBackupFile(backupPath);
    if (!verify.ok) {
      await invoke<void>("delete_file", { path: backupPath }).catch(() => {});
      throw new Error(
        `Backup created but failed verification: ${verify.errors.join("; ")}`
      );
    }

    await dataIntegrityService.recordSuccessfulBackup(backupPath);
    await this.pruneOldBackups(DEFAULT_MAX_BACKUPS);

    const info = await invoke<RustFileInfo>("get_file_info", { path: backupPath });
    return toBackupFile(info);
  }

  async listBackups(): Promise<BackupFile[]> {
    const dir = await this.backupDir();
    const files = await invoke<RustFileInfo[]>("list_backup_files", {
      dir,
      ext: BACKUP_EXT,
    });
    return files
      .filter((f) => f.name.startsWith("apihub_cache_"))
      .map(toBackupFile);
  }

  async verifyBackup(backupPath: string): Promise<{ ok: boolean; errors: string[] }> {
    return this.verifyBackupFile(backupPath);
  }

  async restoreBackup(backupPath: string): Promise<void> {
    // 1. Verify before touching anything.
    const verify = await this.verifyBackupFile(backupPath);
    if (!verify.ok) {
      throw new Error(
        `Backup verification failed: ${verify.errors.join("; ")}`
      );
    }

    // 2. Get the filesystem path of the live database.
    const mainDb = await this.mainDbPath();

    // 3. Close the current DB connection so the file can be replaced.
    await closeDatabase();

    // 4. Copy backup over the live DB (Rust preserves the current file as .pre_restore).
    await invoke<void>("copy_file_safe", { src: backupPath, dest: mainDb });

    // 5. Reload the application to reinitialize with the restored database.
    window.location.reload();
  }

  async deleteBackup(backupPath: string): Promise<void> {
    await invoke<void>("delete_file", { path: backupPath });
  }

  private async verifyBackupFile(
    backupPath: string
  ): Promise<{ ok: boolean; errors: string[] }> {
    const sqliteUri = `sqlite:${backupPath}`;
    try {
      const backupDb = await Database.load(sqliteUri);
      const rows = await backupDb.select<Array<{ integrity_check: string }>>(
        "PRAGMA integrity_check"
      );
      await backupDb.close();
      const errors = rows
        .map((r) => r.integrity_check)
        .filter((v) => v !== "ok");
      return { ok: errors.length === 0, errors };
    } catch (err) {
      return {
        ok: false,
        errors: [
          `Could not open backup for verification: ${err instanceof Error ? err.message : String(err)}`,
        ],
      };
    }
  }

  private async pruneOldBackups(maxBackups: number): Promise<void> {
    try {
      const backups = await this.listBackups();
      if (backups.length <= maxBackups) return;
      for (const backup of backups.slice(maxBackups)) {
        await invoke<void>("delete_file", { path: backup.path }).catch(() => {});
      }
    } catch { /* non-critical */ }
  }
}

export const cacheBackupService = new CacheBackupService();
