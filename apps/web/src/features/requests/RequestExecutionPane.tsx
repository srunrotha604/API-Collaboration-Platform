"use client";

import "./RequestExecutionPane.css";
import { useState } from "react";
import type { RequestExecutionResponse } from "@apihub/api-client";
import { requestExecutionService } from "@/lib/api";

// ── Constants ─────────────────────────────────────────────────────────────

const METHOD_COLOR: Record<string, string> = {
  GET: "#10b981",
  POST: "#f59e0b",
  PUT: "#6366f1",
  PATCH: "#8b5cf6",
  DELETE: "#ef4444",
  HEAD: "#64748b",
  OPTIONS: "#94a3b8",
};

const PREVIEW_LIMIT = 1_048_576; // 1 MiB client-side display limit

// ── Helpers ───────────────────────────────────────────────────────────────

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

function tryFormatJson(raw: string): { text: string; isJson: boolean } {
  try {
    return { text: JSON.stringify(JSON.parse(raw), null, 2), isJson: true };
  } catch {
    return { text: raw, isJson: false };
  }
}

// ── Types ─────────────────────────────────────────────────────────────────

type ResponseTab = "body" | "headers" | "details";

interface Props {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  requestName: string;
  method: string;
  url: string;
  collectionName: string;
}

// ── Component ─────────────────────────────────────────────────────────────

export function RequestExecutionPane({
  workspaceId,
  collectionId,
  requestId,
  requestName,
  method,
  url,
  collectionName,
}: Props) {
  const [executing, setExecuting] = useState(false);
  const [response, setResponse] = useState<RequestExecutionResponse | null>(null);
  const [execError, setExecError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResponseTab>("body");
  const [copied, setCopied] = useState(false);

  async function handleSend() {
    if (executing) return;
    setExecuting(true);
    setExecError(null);
    try {
      const result = await requestExecutionService.execute(workspaceId, collectionId, requestId);
      setResponse(result);
      setActiveTab("body");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to execute request.";
      setExecError(msg);
      // Previous response intentionally preserved — do NOT clear it
    } finally {
      setExecuting(false);
    }
  }

  function handleCopy() {
    const body = response?.responseBody ?? "";
    navigator.clipboard.writeText(body).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => { /* clipboard unavailable */ });
  }

  // ── Response body ────────────────────────────────────────────────────────

  const rawBody = response?.responseBody ?? "";
  const previewTruncated = rawBody.length > PREVIEW_LIMIT;
  const bodyForDisplay = previewTruncated ? rawBody.slice(0, PREVIEW_LIMIT) : rawBody;
  const { text: formattedBody, isJson } = bodyForDisplay
    ? tryFormatJson(bodyForDisplay)
    : { text: "", isJson: false };

  // ── Status badge class ───────────────────────────────────────────────────

  const statusClass = (() => {
    if (!response?.statusCode) return response && !response.isSuccessful ? "rp-status--error" : "";
    if (response.statusCode < 300) return "rp-status--success";
    if (response.statusCode < 400) return "rp-status--redirect";
    if (response.statusCode < 500) return "rp-status--warning";
    return "rp-status--error";
  })();

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="rp-root">
      {/* Request header: method + name + Send button */}
      <div className="rp-header">
        <div className="rp-header__info">
          <span className="rp-method" style={{ color: METHOD_COLOR[method] ?? "#64748b" }}>
            {method}
          </span>
          <span className="rp-name">{requestName}</span>
        </div>
        <button
          type="button"
          className="rp-send-btn"
          onClick={() => void handleSend()}
          disabled={executing}
        >
          {executing ? (
            <>
              <span className="rp-send-btn__spinner" aria-hidden="true" />
              Sending…
            </>
          ) : (
            "Send"
          )}
        </button>
      </div>

      {/* Saved URL (read-only) */}
      <div className="rp-url-bar">
        <span className="rp-url-bar__label">URL</span>
        <span className="rp-url-bar__value">
          {url || <em className="rp-url-bar__empty">No URL set</em>}
        </span>
      </div>

      {/* Collection breadcrumb */}
      <div className="rp-breadcrumb">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
        {collectionName}
      </div>

      {/* Network / execution error (not an HTTP error response) */}
      {execError && (
        <div className="rp-exec-error" role="alert">
          Execution failed: {execError}
        </div>
      )}

      {/* Empty state */}
      {!response && !executing && (
        <div className="rp-empty">
          <div className="rp-empty__icon" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <p>Click <strong>Send</strong> to execute this request.</p>
          <span>The backend resolves environment variables automatically.</span>
        </div>
      )}

      {/* Loading — first execution */}
      {executing && !response && (
        <div className="rp-empty rp-empty--loading">
          <div className="rp-spinner-lg" aria-label="Executing request…" />
          <p>Executing…</p>
        </div>
      )}

      {/* Response viewer */}
      {response && (
        <div className="rp-response">
          {/* Status bar — aria-live announces new results to screen readers */}
          <div className="rp-response__status-bar" aria-live="polite" aria-atomic="true">
            <span className={`rp-status ${statusClass}`}>
              {response.statusCode ?? (response.isSuccessful ? "OK" : "Error")}{" "}
              {response.reasonPhrase ?? ""}
            </span>
            <span className="rp-response__meta-item">{response.durationMs} ms</span>
            {response.responseSizeBytes != null && (
              <span className="rp-response__meta-item">{formatBytes(response.responseSizeBytes)}</span>
            )}
            {executing && (
              <span className="rp-spinner-sm" aria-label="Refreshing…" />
            )}
          </div>

          {/* Server-reported error message (e.g. connection refused, timeout) */}
          {response.errorMessage && (
            <div className="rp-response__error-msg" role="alert">
              {response.errorMessage}
            </div>
          )}

          {/* Backend truncation warning */}
          {response.responseBodyTruncated && (
            <div className="rp-response__warn">
              Response body was truncated by the server (limit: 5 MiB). Full body available in execution history.
            </div>
          )}

          {/* Client-side display limit warning */}
          {!response.responseBodyTruncated && previewTruncated && (
            <div className="rp-response__warn">
              Display limited to {formatBytes(PREVIEW_LIMIT)}. Full response is preserved in execution history.
            </div>
          )}

          {/* Response tabs */}
          <div role="tablist" className="rp-tabs" aria-label="Response sections">
            {(["body", "headers", "details"] as ResponseTab[]).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                id={`rp-tab-${tab}`}
                aria-selected={activeTab === tab}
                aria-controls={`rp-panel-${tab}`}
                className={`rp-tab${activeTab === tab ? " rp-tab--active" : ""}`}
                onClick={() => setActiveTab(tab)}
              >
                {tab === "headers"
                  ? `Headers (${Object.keys(response.responseHeaders).length})`
                  : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div className="rp-tab-content">

            {/* Body */}
            {activeTab === "body" && (
              <div className="rp-body-panel" role="tabpanel" id="rp-panel-body" aria-labelledby="rp-tab-body">
                <div className="rp-body-toolbar">
                  <span className="rp-body-toolbar__type">
                    {isJson ? "JSON" : (response.contentType ?? "Text")}
                  </span>
                  <button type="button" className="rp-copy-btn" onClick={handleCopy}>
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>
                {formattedBody ? (
                  <pre className="rp-body-pre">{formattedBody}</pre>
                ) : (
                  <div className="rp-body-empty">No response body.</div>
                )}
              </div>
            )}

            {/* Headers */}
            {activeTab === "headers" && (
              <div className="rp-headers-panel" role="tabpanel" id="rp-panel-headers" aria-labelledby="rp-tab-headers">
                {Object.keys(response.responseHeaders).length === 0 ? (
                  <div className="rp-headers-empty">No response headers.</div>
                ) : (
                  <table className="rp-headers-table">
                    <thead>
                      <tr>
                        <th>Header</th>
                        <th>Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(response.responseHeaders).map(([name, values]) => (
                        <tr key={name}>
                          <td className="rp-headers-table__name">{name}</td>
                          <td>{values.join(", ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Details */}
            {activeTab === "details" && (
              <div className="rp-details-panel" role="tabpanel" id="rp-panel-details" aria-labelledby="rp-tab-details">
                <dl className="rp-details">
                  <dt>Method</dt>
                  <dd>{response.method}</dd>
                  <dt>URL</dt>
                  <dd className="rp-details__url">{response.url}</dd>
                  <dt>Status</dt>
                  <dd>{response.statusCode != null ? `${response.statusCode} ${response.reasonPhrase ?? ""}`.trim() : "No status"}</dd>
                  <dt>Content Type</dt>
                  <dd>{response.contentType ?? "Unknown"}</dd>
                  <dt>Response Size</dt>
                  <dd>{response.responseSizeBytes != null ? formatBytes(response.responseSizeBytes) : "Unknown"}</dd>
                  <dt>Duration</dt>
                  <dd>{response.durationMs} ms</dd>
                  <dt>Started At</dt>
                  <dd>{new Date(response.startedAt).toLocaleString()}</dd>
                  <dt>Completed At</dt>
                  <dd>{new Date(response.completedAt).toLocaleString()}</dd>
                  {response.environmentAudit && (
                    <>
                      <dt>Env Variables</dt>
                      <dd>{response.environmentAudit.resolvedVariableCount} resolved</dd>
                    </>
                  )}
                  <dt>Execution ID</dt>
                  <dd className="rp-details__id">{response.executionId}</dd>
                </dl>
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
