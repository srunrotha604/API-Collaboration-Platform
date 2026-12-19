import { useEffect, useState } from "react";

import { updateService, type UpdateStatus } from "../../services/app/update.service";
import "./UpdateBanner.css";

/**
 * Floating update notice for screens without the app header (landing and
 * sign-in). The header badge covers signed-in users; this covers everyone
 * else, so an update is never invisible just because the user is signed out.
 */
export function UpdateBanner() {
  const [status, setStatus] = useState<UpdateStatus>(updateService.getUpdateStatus());
  const [percent, setPercent] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => updateService.onStatusChange(setStatus), []);
  useEffect(() => updateService.onProgress((p) => setPercent(p.percent)), []);

  const visible =
    !dismissed &&
    (status === "available" || status === "downloading" || status === "ready" || status === "error");
  if (!visible) return null;

  const version = updateService.updateInfo?.version;

  return (
    <div className="update-banner" role="status">
      {status === "available" && (
        <>
          <span>APIHub {version ? `v${version}` : "update"} is available.</span>
          <button type="button" className="update-banner__action"
            onClick={() => void updateService.downloadUpdate()}>
            Install update
          </button>
          <button type="button" className="update-banner__close" aria-label="Dismiss"
            onClick={() => setDismissed(true)}>×</button>
        </>
      )}

      {status === "downloading" && (
        <span>Downloading update{percent !== null ? ` — ${percent}%` : "…"}</span>
      )}

      {status === "ready" && (
        <span>Update installed. Quit APIHub (⌘Q) and open it again to finish.</span>
      )}

      {status === "error" && (
        <>
          <span>Update failed: {updateService.lastError ?? "unknown error"}</span>
          <button type="button" className="update-banner__close" aria-label="Dismiss"
            onClick={() => setDismissed(true)}>×</button>
        </>
      )}
    </div>
  );
}
