import "./RequestEditor.css";
import { useEffect, useState } from "react";
import type { ApiRequestListItem, HttpMethod } from "@apihub/types";

const METHODS: HttpMethod[] = [
  "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS",
];

type EditorTab = "params" | "headers" | "body";

export interface SendPayload {
  method: string;
  url: string;
  headers: string;
  body: string;
}

interface Props {
  request: ApiRequestListItem | null;
  onSend: (data: SendPayload) => Promise<void>;
}

export function RequestEditor({ request, onSend }: Props) {
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [url, setUrl] = useState("");
  const [headers, setHeaders] = useState("{}");
  const [body, setBody] = useState("");
  const [activeTab, setActiveTab] = useState<EditorTab>("params");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!request) return;
    setMethod(request.method);
    setUrl(request.url);
    setHeaders("{}");
    setBody("");
    setError(null);
    setActiveTab("params");
  }, [request?.id]);

  async function handleSend() {
    if (!url.trim()) {
      setError("Enter a request URL.");
      return;
    }

    let parsedHeaders: unknown;
    try {
      parsedHeaders = JSON.parse(headers);
      if (!parsedHeaders || typeof parsedHeaders !== "object" || Array.isArray(parsedHeaders)) {
        throw new Error();
      }
    } catch {
      setError("Headers must contain a valid JSON object.");
      return;
    }

    setSending(true);
    setError(null);
    try {
      await onSend({ method, url, headers: JSON.stringify(parsedHeaders), body });
    } catch {
      setError("Request execution failed.");
    } finally {
      setSending(false);
    }
  }

  if (!request) {
    return (
      <div className="re">
        <div className="re__empty">
          <span className="re__empty-icon">⚡</span>
          <p className="re__empty-text">No request selected</p>
          <p className="re__empty-hint">Pick a request from the explorer to open it here.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="re">
      {/* Title */}
      <div className="re__title">
        <h2 className="re__title-name">{request.name}</h2>
      </div>

      {/* URL bar */}
      <div className="re__url-bar">
        <select
          className={`re__method-select re__method-select--${method.toLowerCase()}`}
          value={method}
          onChange={(e) => setMethod(e.target.value as HttpMethod)}
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>

        <input
          className="re__url-input"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://api.example.com/endpoint"
          onKeyDown={(e) => { if (e.key === "Enter") void handleSend(); }}
        />

        <button
          type="button"
          className="re__send-btn"
          onClick={() => void handleSend()}
          disabled={sending}
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>

      {/* Tabs */}
      <nav className="re__tabs">
        {(["params", "headers", "body"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className={`re__tab${activeTab === tab ? " re__tab--active" : ""}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </nav>

      {/* Error */}
      {error && (
        <div className="re__error" role="alert">
          ⚠ {error}
        </div>
      )}

      {/* Panel */}
      <div className="re__panel">
        {activeTab === "params" && (
          <p className="re__placeholder">Query parameter editor coming in the next step.</p>
        )}

        {activeTab === "headers" && (
          <textarea
            className="re__textarea"
            value={headers}
            onChange={(e) => setHeaders(e.target.value)}
            placeholder={'{\n  "Content-Type": "application/json"\n}'}
            rows={10}
            spellCheck={false}
          />
        )}

        {activeTab === "body" && (
          <textarea
            className="re__textarea"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={'{\n  "key": "value"\n}'}
            rows={14}
            spellCheck={false}
          />
        )}
      </div>
    </div>
  );
}
