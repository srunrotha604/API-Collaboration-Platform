import type { ReleaseChannel } from "../../settings/settings.types";

// ── Types ──────────────────────────────────────────────────────────────────

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "ready"
  | "installing"
  | "error";

export interface UpdateInfo {
  version: string;
  releaseNotes: string | null;
  releaseDate: string | null;
}

export interface DownloadProgress {
  downloaded: number;
  total: number | null;
  /** 0–100, or null when total is unknown */
  percent: number | null;
}

export type UpdateStatusListener = (status: UpdateStatus) => void;
export type ProgressListener = (progress: DownloadProgress) => void;

// ── Channel endpoint map ───────────────────────────────────────────────────
// Reference only — the active endpoint is set in tauri.conf.json (stable).
// Channel selection at runtime is done via the X-Release-Channel request header;
// the update server routes to the right artifact based on that header value.

const CHANNEL_ENDPOINTS: Record<ReleaseChannel, string> = {
  stable: "https://releases.apihub.chabhouy.com/update/stable/{{target}}/{{arch}}/{{current_version}}",
  beta: "https://releases.apihub.chabhouy.com/update/beta/{{target}}/{{arch}}/{{current_version}}",
  development: "https://releases.apihub.chabhouy.com/update/development/{{target}}/{{arch}}/{{current_version}}",
};

// ── Lazy Tauri imports ─────────────────────────────────────────────────────
// Imported lazily so that a plain-browser dev build (without the Tauri runtime)
// doesn't crash on startup — the update service is only functional inside Tauri.

async function getTauriUpdater() {
  try {
    return await import("@tauri-apps/plugin-updater");
  } catch {
    return null;
  }
}

// ── Service ────────────────────────────────────────────────────────────────

class UpdateService {
  private _status: UpdateStatus = "idle";
  private _updateInfo: UpdateInfo | null = null;
  private _progress: DownloadProgress = { downloaded: 0, total: null, percent: null };
  private _error: string | null = null;
  private _pendingUpdate: { downloadAndInstall: (cb: (e: unknown) => void) => Promise<void> } | null = null;
  private _statusListeners = new Set<UpdateStatusListener>();
  private _progressListeners = new Set<ProgressListener>();
  private _abortController: AbortController | null = null;

  get status(): UpdateStatus { return this._status; }
  get updateInfo(): UpdateInfo | null { return this._updateInfo; }
  get progress(): DownloadProgress { return this._progress; }
  get lastError(): string | null { return this._error; }

  onStatusChange(listener: UpdateStatusListener): () => void {
    this._statusListeners.add(listener);
    return () => this._statusListeners.delete(listener);
  }

  onProgress(listener: ProgressListener): () => void {
    this._progressListeners.add(listener);
    return () => this._progressListeners.delete(listener);
  }

  getUpdateStatus(): UpdateStatus {
    return this._status;
  }

  getReleaseChannel(): ReleaseChannel {
    try {
      const raw = localStorage.getItem("apihub:settings");
      if (raw) {
        const parsed = JSON.parse(raw) as { updates?: { releaseChannel?: string } };
        const ch = parsed?.updates?.releaseChannel;
        if (ch === "stable" || ch === "beta" || ch === "development") return ch;
      }
    } catch { /* ignore */ }
    return "stable";
  }

  setReleaseChannel(channel: ReleaseChannel): void {
    try {
      const raw = localStorage.getItem("apihub:settings");
      const settings = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      const updates = (settings["updates"] as Record<string, unknown>) ?? {};
      updates["releaseChannel"] = channel;
      settings["updates"] = updates;
      localStorage.setItem("apihub:settings", JSON.stringify(settings));
    } catch { /* ignore */ }
  }

  async checkForUpdates(channel?: ReleaseChannel): Promise<UpdateInfo | null> {
    if (this._status === "checking" || this._status === "downloading" || this._status === "installing") {
      return null;
    }

    const resolvedChannel = channel ?? this.getReleaseChannel();
    this._setStatus("checking");
    this._error = null;
    this._updateInfo = null;
    this._pendingUpdate = null;

    try {
      const updater = await getTauriUpdater();
      if (!updater) {
        this._setStatus("idle");
        return null;
      }

      const update = await updater.check({
        headers: { "X-Release-Channel": resolvedChannel },
      });

      if (!update) {
        this._setStatus("not-available");
        return null;
      }

      this._pendingUpdate = update;
      const info: UpdateInfo = {
        version: update.version,
        releaseNotes: update.body ?? null,
        releaseDate: update.date ?? null,
      };
      this._updateInfo = info;
      this._setStatus("available");
      return info;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this._setStatus("error");
      return null;
    }
  }

  async downloadUpdate(): Promise<boolean> {
    if (!this._pendingUpdate || this._status !== "available") return false;

    this._setStatus("downloading");
    this._progress = { downloaded: 0, total: null, percent: null };

    try {
      // downloadAndInstall triggers download + install + app restart in one shot.
      // We track progress via the callback and transition to "ready" when finished,
      // then immediately transition to "installing" as the app restarts.
      await this._pendingUpdate.downloadAndInstall((event: unknown) => {
        const e = event as { event: string; data?: { contentLength?: number; chunkLength?: number } };
        if (e.event === "Started") {
          const total = e.data?.contentLength ?? null;
          this._progress = { downloaded: 0, total, percent: total ? 0 : null };
          this._notifyProgress();
        } else if (e.event === "Progress") {
          const chunk = e.data?.chunkLength ?? 0;
          this._progress = {
            downloaded: this._progress.downloaded + chunk,
            total: this._progress.total,
            percent: this._progress.total
              ? Math.round(((this._progress.downloaded + chunk) / this._progress.total) * 100)
              : null,
          };
          this._notifyProgress();
        } else if (e.event === "Finished") {
          this._progress = {
            downloaded: this._progress.total ?? this._progress.downloaded,
            total: this._progress.total,
            percent: 100,
          };
          this._notifyProgress();
        }
      });
      // If we reach here without a restart, transition to ready
      this._setStatus("ready");
      return true;
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
      this._setStatus("error");
      return false;
    }
  }

  async installUpdate(): Promise<void> {
    if (this._status !== "ready" && this._status !== "available") return;
    this._setStatus("installing");
    // downloadAndInstall triggers restart; installUpdate is a no-op alias for UX
    // when the user clicks "Install and restart" after the download finishes.
    // The actual install already happened in downloadUpdate().
  }

  cancelCheck(): void {
    this._abortController?.abort();
    if (this._status === "checking") {
      this._setStatus("idle");
    }
  }

  reset(): void {
    this._setStatus("idle");
    this._updateInfo = null;
    this._pendingUpdate = null;
    this._error = null;
    this._progress = { downloaded: 0, total: null, percent: null };
  }

  getChannelEndpoint(channel: ReleaseChannel): string {
    return CHANNEL_ENDPOINTS[channel];
  }

  private _setStatus(status: UpdateStatus): void {
    this._status = status;
    this._statusListeners.forEach((l) => l(status));
  }

  private _notifyProgress(): void {
    this._progressListeners.forEach((l) => l(this._progress));
  }
}

export const updateService = new UpdateService();
