import "./ConflictResolutionDialog.css";
import { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp, Loader } from "lucide-react";
import type { ApiRequest } from "@apihub/types";
import type { ConflictType } from "../../services/sync/conflict-resolution.service";

export interface LocalRequestSnapshot {
  method: string;
  url: string;
  headers: Record<string, string>;
  bodyType: string | null;
  body: string | null;
  version: number | null;
}

interface Props {
  resourceName: string;
  resourceType: string;
  conflictType: ConflictType;
  localSnapshot: LocalRequestSnapshot;
  serverRequest: ApiRequest | null;
  loadingServer: boolean;
  onLoadServer: () => void;
  onKeepLocal: () => void;
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function conflictLabel(type: ConflictType): string {
  switch (type) {
    case "version_mismatch":  return "A newer version exists on the server";
    case "updated_on_server": return "This resource was updated by a teammate";
    case "deleted_on_server": return "This resource was deleted on the server";
    case "account_mismatch":  return "Account mismatch detected";
  }
}

function summarizeRequest(r: { method: string; url: string; headers: Record<string, string>; bodyType: string | null; body: string | null }): string[] {
  const lines: string[] = [];
  lines.push(`${r.method}  ${r.url || "(no URL)"}`);
  const hCount = Object.keys(r.headers).length;
  lines.push(`${hCount} header${hCount !== 1 ? "s" : ""}`);
  if (r.bodyType && r.bodyType !== "none") {
    const preview = r.body ? r.body.slice(0, 80).replace(/\n/g, " ") : "(empty)";
    lines.push(`Body [${r.bodyType}]: ${preview}${(r.body?.length ?? 0) > 80 ? "…" : ""}`);
  } else {
    lines.push("No body");
  }
  return lines;
}

export function ConflictResolutionDialog({
  resourceName,
  resourceType,
  conflictType,
  localSnapshot,
  serverRequest,
  loadingServer,
  onLoadServer,
  onKeepLocal,
}: Props) {
  const [confirmLoad, setConfirmLoad] = useState(false);
  const [showCompare, setShowCompare] = useState(false);

  const serverSummary = serverRequest
    ? summarizeRequest({
        method: serverRequest.method,
        url: serverRequest.url,
        headers: serverRequest.headers ?? {},
        bodyType: serverRequest.bodyType,
        body: serverRequest.body,
      })
    : null;

  const localSummary = summarizeRequest({
    method: localSnapshot.method,
    url: localSnapshot.url,
    headers: localSnapshot.headers,
    bodyType: localSnapshot.bodyType,
    body: localSnapshot.body,
  });

  return (
    <div className="crd" role="alert" aria-live="polite">
      <div className="crd__header">
        <AlertTriangle size={15} className="crd__icon" aria-hidden="true" />
        <span className="crd__title">Version Conflict — {resourceType}: {resourceName}</span>
      </div>

      <p className="crd__reason">{conflictLabel(conflictType)}</p>

      <div className="crd__versions">
        <div className="crd__version-item">
          <span className="crd__version-label">Your version</span>
          <span className="crd__version-num">
            {localSnapshot.version !== null ? `v${localSnapshot.version}` : "unknown"}
          </span>
        </div>
        <span className="crd__version-sep" aria-hidden="true">→</span>
        <div className="crd__version-item">
          <span className="crd__version-label">Server version</span>
          <span className="crd__version-num">
            {loadingServer
              ? <Loader size={11} className="crd__spinner" aria-label="Loading…" />
              : serverRequest
                ? `v${serverRequest.version}`
                : "unavailable"
            }
          </span>
        </div>
      </div>

      {serverRequest?.updatedAt && (
        <p className="crd__meta">
          Server version last modified: {formatDate(serverRequest.updatedAt)}
        </p>
      )}

      {/* Compare toggle */}
      {serverRequest && (
        <button
          type="button"
          className="crd__compare-toggle"
          onClick={() => setShowCompare((v) => !v)}
          aria-expanded={showCompare}
        >
          {showCompare ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          Compare changes
        </button>
      )}

      {showCompare && serverRequest && (
        <div className="crd__compare">
          <div className="crd__compare-col">
            <div className="crd__compare-heading">Your changes</div>
            {localSummary.map((line, i) => (
              <div key={i} className="crd__compare-line">{line}</div>
            ))}
          </div>
          <div className="crd__compare-col">
            <div className="crd__compare-heading">Server version</div>
            {serverSummary!.map((line, i) => {
              const different = line !== localSummary[i];
              return (
                <div key={i} className={`crd__compare-line${different ? " crd__compare-line--diff" : ""}`}>
                  {line}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Actions */}
      {!confirmLoad ? (
        <div className="crd__actions">
          <button
            type="button"
            className="crd__btn crd__btn--server"
            onClick={() => setConfirmLoad(true)}
            disabled={loadingServer}
          >
            Load server version
          </button>
          <button
            type="button"
            className="crd__btn crd__btn--local"
            onClick={onKeepLocal}
          >
            Keep my changes
          </button>
        </div>
      ) : (
        <div className="crd__confirm">
          <p className="crd__confirm-text">
            Your unsaved edits will be discarded. Continue?
          </p>
          <div className="crd__actions">
            <button
              type="button"
              className="crd__btn crd__btn--danger"
              onClick={() => { setConfirmLoad(false); onLoadServer(); }}
            >
              Yes, load server version
            </button>
            <button
              type="button"
              className="crd__btn crd__btn--local"
              onClick={() => setConfirmLoad(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
