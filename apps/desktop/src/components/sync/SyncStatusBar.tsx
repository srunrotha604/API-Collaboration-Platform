import "./SyncStatusBar.css";
import { AlertCircle, CheckCircle, Loader, RefreshCw } from "lucide-react";
import { useSyncManager } from "../../contexts/SyncManagerContext";

interface Props {
  workspaceId: string;
}

function formatRelativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const seconds = Math.floor(diff / 1_000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

export function SyncStatusBar({ workspaceId }: Props) {
  const { activeSyncStatus, syncWorkspace } = useSyncManager();

  if (!activeSyncStatus || activeSyncStatus.status === "idle") return null;

  const { status, lastSyncedAt, lastError } = activeSyncStatus;

  return (
    <div
      className={[
        "sync-status-bar",
        `sync-status-bar--${status}`,
      ].join(" ")}
      role="status"
      aria-live="polite"
    >
      <span className="sync-status-bar__icon" aria-hidden="true">
        {status === "syncing" && <Loader size={12} className="sync-status-bar__spinner" />}
        {status === "success" && <CheckCircle size={12} />}
        {status === "error" && <AlertCircle size={12} />}
      </span>

      <span className="sync-status-bar__label">
        {status === "syncing" && "Syncing…"}
        {status === "success" && lastSyncedAt && `Synced ${formatRelativeTime(lastSyncedAt)}`}
        {status === "error" && (lastError ?? "Sync failed")}
      </span>

      {status === "error" && (
        <button
          type="button"
          className="sync-status-bar__retry"
          onClick={() => syncWorkspace(workspaceId, true)}
          title="Retry sync"
        >
          <RefreshCw size={11} />
          Retry
        </button>
      )}

      {status !== "syncing" && (
        <button
          type="button"
          className="sync-status-bar__sync-now"
          onClick={() => syncWorkspace(workspaceId, true)}
          title="Sync now"
          aria-label="Sync now"
        >
          <RefreshCw size={11} />
        </button>
      )}
    </div>
  );
}
