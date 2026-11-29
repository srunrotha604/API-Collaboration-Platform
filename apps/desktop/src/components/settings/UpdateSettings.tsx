import { useCallback, useEffect, useRef, useState } from "react";
import "./UpdateSettings.css";
import { useSettings } from "../../contexts/SettingsContext";
import { appInfoService } from "../../services/app/app-info.service";
import {
  updateService,
  type UpdateInfo,
  type UpdateStatus,
  type DownloadProgress,
} from "../../services/app/update.service";
import type { ReleaseChannel } from "../../settings/settings.types";

const CHANNEL_LABELS: Record<ReleaseChannel, string> = {
  stable: "Stable",
  beta: "Beta",
  development: "Development",
};

const CHANNEL_DESCRIPTIONS: Record<ReleaseChannel, string> = {
  stable: "Production releases. Recommended for most users.",
  beta: "Pre-release builds. May contain bugs.",
  development: "Nightly builds. Expect instability.",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return iso;
  }
}

export function UpdateSettings() {
  const { settings, updateSettings } = useSettings();
  const { releaseChannel, autoCheck } = settings.updates;

  const [currentVersion, setCurrentVersion] = useState<string | null>(null);
  const [status, setStatus] = useState<UpdateStatus>(updateService.getUpdateStatus());
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(updateService.updateInfo);
  const [progress, setProgress] = useState<DownloadProgress>(updateService.progress);
  const [checkError, setCheckError] = useState<string | null>(updateService.lastError);

  const isFirstMount = useRef(true);

  // Load the current app version once
  useEffect(() => {
    void appInfoService.getAppInfo().then((info) => setCurrentVersion(info.version));
  }, []);

  // Subscribe to status and progress updates
  useEffect(() => {
    const unsubStatus = updateService.onStatusChange((s) => {
      setStatus(s);
      setUpdateInfo(updateService.updateInfo);
      setCheckError(updateService.lastError);
    });
    const unsubProgress = updateService.onProgress((p) => setProgress(p));
    return () => {
      unsubStatus();
      unsubProgress();
    };
  }, []);

  // Auto-check on mount if enabled and we haven't checked recently
  useEffect(() => {
    if (!isFirstMount.current) return;
    isFirstMount.current = false;
    if (autoCheck && status === "idle") {
      void updateService.checkForUpdates(releaseChannel);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCheckNow = useCallback(() => {
    setCheckError(null);
    void updateService.checkForUpdates(releaseChannel);
  }, [releaseChannel]);

  const handleDownload = useCallback(() => {
    void updateService.downloadUpdate();
  }, []);

  const handleChannelChange = useCallback(
    (channel: ReleaseChannel) => {
      updateSettings({ updates: { releaseChannel: channel } });
      updateService.reset();
    },
    [updateSettings],
  );

  const handleAutoCheckToggle = useCallback(() => {
    updateSettings({ updates: { autoCheck: !autoCheck } });
  }, [autoCheck, updateSettings]);

  const isChecking = status === "checking";
  const isDownloading = status === "downloading";
  const isInstalling = status === "installing";
  const busy = isChecking || isDownloading || isInstalling;

  return (
    <div className="update-settings">
      {/* ── Current version ──────────────────────────────────────────────── */}
      <div className="update-settings__section">
        <h2 className="update-settings__title">Updates</h2>
        <div className="update-settings__version-row">
          <span className="update-settings__version-label">Current version</span>
          <span className="update-settings__version-value">
            {currentVersion ?? "—"}
          </span>
        </div>
      </div>

      {/* ── Release channel ──────────────────────────────────────────────── */}
      <div className="update-settings__card">
        <h3 className="update-settings__card-title">Release channel</h3>
        <div className="update-settings__channels">
          {(["stable", "beta", "development"] as ReleaseChannel[]).map((ch) => (
            <label
              key={ch}
              className={[
                "update-settings__channel-option",
                releaseChannel === ch ? "update-settings__channel-option--active" : "",
              ].filter(Boolean).join(" ")}
            >
              <input
                type="radio"
                name="release-channel"
                value={ch}
                checked={releaseChannel === ch}
                onChange={() => handleChannelChange(ch)}
                className="update-settings__channel-radio"
              />
              <span className="update-settings__channel-name">{CHANNEL_LABELS[ch]}</span>
              <span className="update-settings__channel-desc">{CHANNEL_DESCRIPTIONS[ch]}</span>
            </label>
          ))}
        </div>

        <label className="update-settings__toggle-row">
          <span className="update-settings__toggle-label">Check for updates automatically</span>
          <button
            type="button"
            role="switch"
            aria-checked={autoCheck}
            onClick={handleAutoCheckToggle}
            className={[
              "update-settings__toggle",
              autoCheck ? "update-settings__toggle--on" : "",
            ].filter(Boolean).join(" ")}
          >
            <span className="update-settings__toggle-thumb" />
          </button>
        </label>
      </div>

      {/* ── Check / status ───────────────────────────────────────────────── */}
      <div className="update-settings__card">
        <h3 className="update-settings__card-title">Available update</h3>

        {status === "idle" && (
          <p className="update-settings__hint">Click "Check for updates" to look for a new version.</p>
        )}

        {isChecking && (
          <p className="update-settings__hint update-settings__hint--muted">Checking for updates…</p>
        )}

        {status === "not-available" && (
          <p className="update-settings__hint update-settings__hint--ok">
            APIHub is up to date.
          </p>
        )}

        {(status === "available" || status === "downloading" || status === "ready" || status === "installing") && updateInfo && (
          <div className="update-settings__update-info">
            <div className="update-settings__update-row">
              <span className="update-settings__update-label">Version</span>
              <span className="update-settings__update-value">{updateInfo.version}</span>
            </div>
            {updateInfo.releaseDate && (
              <div className="update-settings__update-row">
                <span className="update-settings__update-label">Released</span>
                <span className="update-settings__update-value">{formatDate(updateInfo.releaseDate)}</span>
              </div>
            )}
            {updateInfo.releaseNotes && (
              <div className="update-settings__notes">
                <p className="update-settings__notes-heading">Release notes</p>
                <pre className="update-settings__notes-body">{updateInfo.releaseNotes}</pre>
              </div>
            )}
          </div>
        )}

        {isDownloading && (
          <div className="update-settings__progress-wrap">
            <div className="update-settings__progress-bar">
              <div
                className="update-settings__progress-fill"
                style={{ width: `${progress.percent ?? 0}%` }}
              />
            </div>
            <p className="update-settings__progress-label">
              {progress.percent !== null
                ? `${progress.percent}% — ${formatBytes(progress.downloaded)}${progress.total ? ` / ${formatBytes(progress.total)}` : ""}`
                : `Downloading… ${formatBytes(progress.downloaded)}`}
            </p>
          </div>
        )}

        {status === "ready" && (
          <p className="update-settings__hint update-settings__hint--ok">
            Update downloaded. The app will restart to apply it.
          </p>
        )}

        {status === "installing" && (
          <p className="update-settings__hint update-settings__hint--muted">
            Applying update… The app will restart shortly.
          </p>
        )}

        {status === "error" && checkError && (
          <p className="update-settings__error">{checkError}</p>
        )}

        <div className="update-settings__actions">
          {!busy && status !== "ready" && (
            <button
              type="button"
              className="update-settings__btn update-settings__btn--primary"
              onClick={handleCheckNow}
            >
              Check for updates
            </button>
          )}

          {status === "available" && !isDownloading && (
            <button
              type="button"
              className="update-settings__btn update-settings__btn--accent"
              onClick={handleDownload}
            >
              Download update
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
