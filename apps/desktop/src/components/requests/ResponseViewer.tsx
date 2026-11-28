import { useState } from "react";
import "./ResponseViewer.css";
import type { RequestExecutionResponse } from "@apihub/api-client";

interface ResponseViewerProps {
  response: RequestExecutionResponse | null;
}

type ResponseTab = "body" | "headers" | "details";

export function ResponseViewer({ response }: ResponseViewerProps) {
  const [activeTab, setActiveTab] = useState<ResponseTab>("body");

  if (!response) {
    return (
      <div className="response-empty">
        Send a request to see the response.
      </div>
    );
  }

  const formattedBody = (() => {
    if (!response.responseBody) return "No response body";
    try {
      return JSON.stringify(JSON.parse(response.responseBody), null, 2);
    } catch {
      return response.responseBody;
    }
  })();

  const statusClass = response.statusCode
    ? response.statusCode < 300
      ? "response-status--success"
      : response.statusCode < 500
        ? "response-status--warning"
        : "response-status--error"
    : "response-status--error";

  return (
    <section className="response-viewer">
      <header className="response-header">
        <h3 className="response-title">Response</h3>

        <div className="response-meta">
          <span className={`response-status ${statusClass}`}>
            {response.statusCode ?? "No status"}{" "}
            {response.reasonPhrase ?? ""}
          </span>
          <span className="response-meta-item">{response.durationMs} ms</span>
          <span className="response-meta-item">
            {response.responseSizeBytes != null
              ? `${response.responseSizeBytes} B`
              : "Unknown size"}
          </span>
        </div>
      </header>

      {response.errorMessage && (
        <div className="response-error">{response.errorMessage}</div>
      )}

      {response.responseBodyTruncated && (
        <div className="response-warning">Response body was truncated at 5 MiB.</div>
      )}

      <nav className="response-tabs">
        {(["body", "headers", "details"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className={`response-tab${activeTab === tab ? " response-tab--active" : ""}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab === "headers"
              ? `Headers (${Object.keys(response.responseHeaders).length})`
              : tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </nav>

      <div className="response-content">
        {activeTab === "body" && (
          <pre className="response-body">{formattedBody}</pre>
        )}

        {activeTab === "headers" && (
          <table className="response-headers-table">
            <tbody>
              {Object.entries(response.responseHeaders).map(([name, values]) => (
                <tr key={name}>
                  <td className="response-headers-name">{name}</td>
                  <td>{values.join(", ")}</td>
                </tr>
              ))}
              {Object.keys(response.responseHeaders).length === 0 && (
                <tr>
                  <td colSpan={2} className="response-headers-empty">No response headers.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {activeTab === "details" && (
          <dl className="response-details">
            <dt>Execution ID</dt>
            <dd>{response.executionId}</dd>
            <dt>Request ID</dt>
            <dd>{response.apiRequestId}</dd>
            <dt>Method</dt>
            <dd>{response.method}</dd>
            <dt>URL</dt>
            <dd>{response.url}</dd>
            <dt>Content Type</dt>
            <dd>{response.contentType ?? "Unknown"}</dd>
            <dt>Started At</dt>
            <dd>{new Date(response.startedAt).toLocaleString()}</dd>
            <dt>Completed At</dt>
            <dd>{new Date(response.completedAt).toLocaleString()}</dd>
          </dl>
        )}
      </div>
    </section>
  );
}
