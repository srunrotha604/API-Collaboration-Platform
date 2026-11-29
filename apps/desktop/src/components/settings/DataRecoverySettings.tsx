import { useCallback, useEffect, useState } from "react";
import "./DataRecoverySettings.css";
import { dataIntegrityService, type IntegrityCheckResult, type DatabaseStatistics } from "../../services/storage/data-integrity.service";
import { cacheBackupService, type BackupFile } from "../../services/storage/cache-backup.service";

// ── Helpers ────────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatTableName(name: string): string {
  return name.replace(/^cached_/, "").replace(/_/g, " ");
}

// ── Icons ──────────────────────────────────────────────────────────────────

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
      <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/>
      <path d="M19 6l-1 14H6L5 6"/>
      <path d="M10 11v6"/><path d="M14 11v6"/>
      <path d="M9 6V4h6v2"/>
    </svg>
  );
}

function VerifyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

// ── Health badge ───────────────────────────────────────────────────────────

function HealthBadge({ result }: { result: IntegrityCheckResult | null }) {
  if (!result) {
    return (
      <span className="dr-settings__badge dr-settings__badge--neutral">
        <span className="dr-settings__badge-dot" />
        Not checked yet
      </span>
    );
  }
  if (result.ok) {
    return (
      <span className="dr-settings__badge dr-settings__badge--healthy">
        <CheckIcon />
        Healthy
      </span>
    );
  }
  return (
    <span className="dr-settings__badge dr-settings__badge--error">
      <WarningIcon />
      Issues found
    </span>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

type FeedbackState = { kind: "success" | "error"; message: string } | null;

export function DataRecoverySettings() {
  const [lastCheck, setLastCheck] = useState<IntegrityCheckResult | null>(null);
  const [stats, setStats] = useState<DatabaseStatistics | null>(null);
  const [backups, setBackups] = useState<BackupFile[]>([]);
  const [lastBackup, setLastBackup] = useState<{ at: string; path: string } | null>(null);

  const [checkBusy, setCheckBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [repairBusy, setRepairBusy] = useState(false);
  const [busyBackupPath, setBusyBackupPath] = useState<string | null>(null);

  const [confirmRestore, setConfirmRestore] = useState<BackupFile | null>(null);
  const [verifyResult, setVerifyResult] = useState<{ path: string; ok: boolean; errors: string[] } | null>(null);

  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const setTemporaryFeedback = (fb: FeedbackState) => {
    setFeedback(fb);
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    const [check, dbStats, backupList, lastSuccessfulBackup] = await Promise.all([
      dataIntegrityService.getLastIntegrityCheck().catch(() => null),
      dataIntegrityService.getDatabaseStatistics().catch(() => null),
      cacheBackupService.listBackups().catch(() => []),
      dataIntegrityService.getLastSuccessfulBackup().catch(() => null),
    ]);
    setLastCheck(check);
    setStats(dbStats);
    setBackups(backupList);
    setLastBackup(lastSuccessfulBackup);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleRunCheck() {
    setCheckBusy(true);
    setFeedback(null);
    try {
      const result = await dataIntegrityService.checkDatabaseIntegrity();
      await dataIntegrityService.recordIntegrityCheck(result);
      setLastCheck(result);
      if (result.ok) {
        setTemporaryFeedback({ kind: "success", message: "Integrity check passed — no issues found." });
      } else {
        setTemporaryFeedback({
          kind: "error",
          message: `Integrity check found ${result.errors.length} issue(s). See details above.`,
        });
      }
      // Refresh stats after check
      const dbStats = await dataIntegrityService.getDatabaseStatistics().catch(() => null);
      setStats(dbStats);
    } catch (err) {
      setTemporaryFeedback({
        kind: "error",
        message: `Check failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setCheckBusy(false);
    }
  }

  async function handleCreateBackup() {
    setBackupBusy(true);
    setFeedback(null);
    try {
      const backup = await cacheBackupService.createBackup();
      setTemporaryFeedback({
        kind: "success",
        message: `Backup created: ${backup.name} (${formatBytes(backup.sizeBytes)})`,
      });
      await loadData();
    } catch (err) {
      setTemporaryFeedback({
        kind: "error",
        message: `Backup failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setBackupBusy(false);
    }
  }

  async function handleVerify(backup: BackupFile) {
    setBusyBackupPath(backup.path);
    try {
      const result = await cacheBackupService.verifyBackup(backup.path);
      setVerifyResult({ path: backup.path, ok: result.ok, errors: result.errors });
    } catch (err) {
      setVerifyResult({
        path: backup.path,
        ok: false,
        errors: [err instanceof Error ? err.message : String(err)],
      });
    } finally {
      setBusyBackupPath(null);
    }
  }

  async function handleRestore(backup: BackupFile) {
    setBusyBackupPath(backup.path);
    setFeedback(null);
    try {
      await cacheBackupService.restoreBackup(backup.path);
      // restoreBackup calls window.location.reload(), so we won't reach here
    } catch (err) {
      setTemporaryFeedback({
        kind: "error",
        message: `Restore failed: ${err instanceof Error ? err.message : String(err)}`,
      });
      setBusyBackupPath(null);
      setConfirmRestore(null);
    }
  }

  async function handleDelete(backup: BackupFile) {
    setBusyBackupPath(backup.path);
    try {
      await cacheBackupService.deleteBackup(backup.path);
      setTemporaryFeedback({ kind: "success", message: `Backup deleted: ${backup.name}` });
      setBackups((prev) => prev.filter((b) => b.path !== backup.path));
    } catch (err) {
      setTemporaryFeedback({
        kind: "error",
        message: `Delete failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setBusyBackupPath(null);
    }
  }

  async function handleRepair() {
    setRepairBusy(true);
    setFeedback(null);
    try {
      const result = await dataIntegrityService.repairDatabase();
      if (result.success) {
        setTemporaryFeedback({ kind: "success", message: result.message });
        const dbStats = await dataIntegrityService.getDatabaseStatistics().catch(() => null);
        setStats(dbStats);
      } else {
        setTemporaryFeedback({ kind: "error", message: result.message });
      }
    } catch (err) {
      setTemporaryFeedback({
        kind: "error",
        message: `Repair failed: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setRepairBusy(false);
    }
  }

  const anyBusy = checkBusy || backupBusy || repairBusy || busyBackupPath !== null;

  return (
    <div className="dr-settings">
      <h2 className="dr-settings__title">Data Recovery</h2>

      {/* ── Database Health ──────────────────────────────────────────── */}
      <section className="dr-settings__section">
        <p className="dr-settings__section-title">Database Health</p>

        <div className="dr-settings__info-grid">
          <div className="dr-settings__info-row">
            <span className="dr-settings__info-label">Status</span>
            <HealthBadge result={lastCheck} />
          </div>
          <div className="dr-settings__info-row">
            <span className="dr-settings__info-label">Last check</span>
            <span className="dr-settings__info-value">
              {lastCheck ? formatDate(lastCheck.checkedAt) : "Never"}
            </span>
          </div>
          <div className="dr-settings__info-row">
            <span className="dr-settings__info-label">Cache size</span>
            <span className="dr-settings__info-value">
              {stats ? formatBytes(stats.sizeBytes) : "—"}
            </span>
          </div>
          <div className="dr-settings__info-row">
            <span className="dr-settings__info-label">Last backup</span>
            <span className="dr-settings__info-value">
              {lastBackup ? formatDate(lastBackup.at) : "Never"}
            </span>
          </div>
        </div>

        {lastCheck && !lastCheck.ok && lastCheck.errors.length > 0 && (
          <ul className="dr-settings__error-list" role="alert">
            {lastCheck.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        )}

        {stats && (
          <div className="dr-settings__table-counts">
            {Object.entries(stats.tableRowCounts).map(([table, count]) => (
              <div key={table} className="dr-settings__table-row">
                <span className="dr-settings__table-name">{formatTableName(table)}</span>
                <span className="dr-settings__table-count">
                  {count < 0 ? "unavailable" : count.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="dr-settings__actions">
          <button
            type="button"
            className="dr-settings__btn dr-settings__btn--secondary"
            disabled={anyBusy}
            onClick={() => void handleRunCheck()}
          >
            {checkBusy && <span className="dr-settings__spinner" aria-hidden="true" />}
            <ShieldIcon />
            {checkBusy ? "Checking…" : "Run integrity check"}
          </button>
          <button
            type="button"
            className="dr-settings__btn dr-settings__btn--secondary"
            disabled={anyBusy}
            onClick={() => void handleRepair()}
          >
            {repairBusy && <span className="dr-settings__spinner" aria-hidden="true" />}
            {repairBusy ? "Vacuuming…" : "Vacuum database"}
          </button>
        </div>
      </section>

      {/* ── Backups ──────────────────────────────────────────────────── */}
      <section className="dr-settings__section">
        <p className="dr-settings__section-title">Backups</p>

        <div className="dr-settings__actions">
          <button
            type="button"
            className="dr-settings__btn dr-settings__btn--primary"
            disabled={anyBusy}
            onClick={() => void handleCreateBackup()}
          >
            {backupBusy && <span className="dr-settings__spinner" aria-hidden="true" />}
            {backupBusy ? "Creating…" : "Create backup"}
          </button>
        </div>

        <div className="dr-settings__backup-list">
          {backups.length === 0 ? (
            <p className="dr-settings__backup-empty">No backups yet.</p>
          ) : (
            backups.map((backup) => {
              const isBusy = busyBackupPath === backup.path;
              const isVerifyShown = verifyResult?.path === backup.path;
              return (
                <div key={backup.path}>
                  <div className="dr-settings__backup-item">
                    <div className="dr-settings__backup-info">
                      <span className="dr-settings__backup-name">{backup.name}</span>
                      <span className="dr-settings__backup-meta">
                        {formatDate(backup.createdAt)} · {formatBytes(backup.sizeBytes)}
                      </span>
                    </div>
                    <div className="dr-settings__backup-actions">
                      <button
                        type="button"
                        className="dr-settings__icon-btn"
                        disabled={anyBusy}
                        title="Verify backup integrity"
                        aria-label={`Verify ${backup.name}`}
                        onClick={() => void handleVerify(backup)}
                      >
                        {isBusy ? (
                          <span className="dr-settings__spinner" aria-hidden="true" />
                        ) : (
                          <VerifyIcon />
                        )}
                      </button>
                      <button
                        type="button"
                        className="dr-settings__icon-btn"
                        disabled={anyBusy}
                        title="Restore this backup"
                        aria-label={`Restore ${backup.name}`}
                        onClick={() => setConfirmRestore(backup)}
                      >
                        <DownloadIcon />
                      </button>
                      <button
                        type="button"
                        className="dr-settings__icon-btn dr-settings__icon-btn--danger"
                        disabled={anyBusy}
                        title="Delete this backup"
                        aria-label={`Delete ${backup.name}`}
                        onClick={() => void handleDelete(backup)}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </div>

                  {isVerifyShown && (
                    <div
                      className={[
                        "dr-settings__feedback",
                        verifyResult.ok
                          ? "dr-settings__feedback--success"
                          : "dr-settings__feedback--error",
                      ].join(" ")}
                      role="status"
                    >
                      {verifyResult.ok
                        ? "Backup integrity verified — no issues found."
                        : `Verification failed: ${verifyResult.errors.join("; ")}`}
                    </div>
                  )}

                  {confirmRestore?.path === backup.path && (
                    <div className="dr-settings__confirm" role="alertdialog" aria-modal="false">
                      <p className="dr-settings__confirm-text">
                        Restore <strong>{backup.name}</strong>? The current database will be
                        preserved as a <code>.pre_restore</code> file, and the app will
                        reload automatically.
                      </p>
                      <div className="dr-settings__confirm-actions">
                        <button
                          type="button"
                          className="dr-settings__btn dr-settings__btn--danger"
                          disabled={busyBackupPath === backup.path}
                          onClick={() => void handleRestore(backup)}
                        >
                          {busyBackupPath === backup.path && (
                            <span className="dr-settings__spinner" aria-hidden="true" />
                          )}
                          Restore and reload
                        </button>
                        <button
                          type="button"
                          className="dr-settings__btn dr-settings__btn--secondary"
                          onClick={() => setConfirmRestore(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* ── Global feedback ──────────────────────────────────────────── */}
      {feedback && (
        <div
          className={[
            "dr-settings__feedback",
            feedback.kind === "success"
              ? "dr-settings__feedback--success"
              : "dr-settings__feedback--error",
          ].join(" ")}
          role="status"
          aria-live="polite"
        >
          {feedback.message}
        </div>
      )}
    </div>
  );
}
