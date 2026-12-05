import { useEffect, useState } from "react";
import "./AboutSettings.css";
import { appInfoService, type AppInfo } from "../../services/app/app-info.service";
import { migrationManager } from "../../services/storage/migration-manager.service";
import { ConfirmDialog } from "../common/ConfirmDialog";
import { getSharedDb } from "../../cache/cache.service";

const DOCS_URL = "https://apihub.chabhouy.com/docs";
const SUPPORT_URL = "https://apihub.chabhouy.com/support";

function ExternalLinkIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
      <polyline points="15 3 21 3 21 9"/>
      <line x1="10" y1="14" x2="21" y2="3"/>
    </svg>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="about-settings__info-row">
      <span className="about-settings__info-label">{label}</span>
      <span className="about-settings__info-value">{value}</span>
    </div>
  );
}

async function purgeAllLocalData(): Promise<void> {
  const db = await getSharedDb();
  await db.execute(`DELETE FROM cached_workspaces`);
  await db.execute(`DELETE FROM cached_collections`);
  await db.execute(`DELETE FROM cached_folders`);
  await db.execute(`DELETE FROM cached_requests_list`);
  await db.execute(`DELETE FROM cached_requests_full`);
  // Preserve schema_version and migration history; remove per-user cache meta
  await db.execute(`DELETE FROM cache_meta WHERE user_id != '__system__'`);
  // Remove only transient runtime keys — do NOT clear settings or update prefs
  try {
    localStorage.removeItem("apihub_running");
    localStorage.removeItem("apihub_perf_metrics");
  } catch { /* ignore */ }
}

export function AboutSettings() {
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [schemaVersion, setSchemaVersion] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [showWipeDialog, setShowWipeDialog] = useState(false);
  const [wipeStatus, setWipeStatus] = useState<"idle" | "done" | "error">("idle");
  const [wipeError, setWipeError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [info, version] = await Promise.all([
          appInfoService.getAppInfo(),
          migrationManager.getCurrentSchemaVersion(),
        ]);
        if (alive) {
          setAppInfo(info);
          setSchemaVersion(version);
        }
      } catch {
        // Ignore — fields will show "—"
      } finally {
        if (alive) setLoading(false);
      }
    }
    void load();
    return () => { alive = false; };
  }, []);

  async function handleWipeConfirm() {
    setShowWipeDialog(false);
    try {
      await purgeAllLocalData();
      setWipeStatus("done");
    } catch (err) {
      setWipeError(err instanceof Error ? err.message : "Unknown error");
      setWipeStatus("error");
    }
  }

  const dash = "—";

  return (
    <div className="about-settings">
      <div className="about-settings__section">
        <h2 className="about-settings__title">About APIHub</h2>
        <p className="about-settings__tagline">API Collaboration Platform</p>
      </div>

      <div className="about-settings__card">
        <h3 className="about-settings__card-title">Application</h3>
        {loading ? (
          <p className="about-settings__loading">Loading…</p>
        ) : (
          <div className="about-settings__info-grid">
            <InfoRow label="Name" value={appInfo?.name ?? dash} />
            <InfoRow label="Version" value={appInfo?.version ?? dash} />
            <InfoRow label="Platform" value={appInfo?.platform ?? dash} />
            <InfoRow label="Architecture" value={appInfo?.architecture ?? dash} />
          </div>
        )}
      </div>

      <div className="about-settings__card">
        <h3 className="about-settings__card-title">Database</h3>
        {loading ? (
          <p className="about-settings__loading">Loading…</p>
        ) : (
          <div className="about-settings__info-grid">
            <InfoRow
              label="Schema version"
              value={schemaVersion !== null ? String(schemaVersion) : dash}
            />
            <InfoRow label="Engine" value="SQLite (WAL mode)" />
          </div>
        )}
      </div>

      <div className="about-settings__card">
        <h3 className="about-settings__card-title">Resources</h3>
        <div className="about-settings__links">
          <a
            href={DOCS_URL}
            target="_blank"
            rel="noreferrer"
            className="about-settings__link"
          >
            Documentation <ExternalLinkIcon />
          </a>
          <a
            href={SUPPORT_URL}
            target="_blank"
            rel="noreferrer"
            className="about-settings__link"
          >
            Support <ExternalLinkIcon />
          </a>
        </div>
      </div>

      <div className="about-settings__card about-settings__card--danger">
        <h3 className="about-settings__card-title about-settings__card-title--danger">
          Local data
        </h3>
        <p className="about-settings__danger-description">
          Deletes all locally cached workspaces, collections, and requests.
          Your account, server data, authentication credentials, and backups
          are not affected. This action cannot be undone.
        </p>

        {wipeStatus === "done" && (
          <p className="about-settings__wipe-success">
            All local cache data has been cleared. Restart the app to reinitialise.
          </p>
        )}
        {wipeStatus === "error" && (
          <p className="about-settings__wipe-error">
            Failed to clear data: {wipeError}
          </p>
        )}

        {wipeStatus === "idle" && (
          <button
            type="button"
            className="about-settings__wipe-btn"
            onClick={() => setShowWipeDialog(true)}
          >
            Delete all local data…
          </button>
        )}
      </div>

      {showWipeDialog && (
        <ConfirmDialog
          title="Delete all local data?"
          description="This permanently removes all cached workspaces, collections, and requests from this device. Your server-side data and backups are not affected."
          confirmLabel="Delete local data"
          onConfirm={() => { void handleWipeConfirm(); }}
          onCancel={() => setShowWipeDialog(false)}
        />
      )}
    </div>
  );
}
