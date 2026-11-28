import "./RequestEditor.css";
import { useEffect, useState } from "react";
import type { ApiRequest, HttpMethod } from "@apihub/types";
import type { RequestExecutionResponse, UpdateApiRequestRequest } from "@apihub/api-client";
import { ApiError } from "@apihub/api-client";
import { requestService, requestExecutionService } from "../../lib/api";
import { ResponseViewer } from "./ResponseViewer";

const METHODS: HttpMethod[] = [
  "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS",
];

type EditorTab = "params" | "headers" | "body";

interface Props {
  workspaceId: string;
  collectionId: string;
  requestId: string;
}

function serializeHeaders(h: Record<string, string>) {
  return Object.keys(h).length > 0 ? JSON.stringify(h, null, 2) : "{}";
}

function serializeQueryParams(q: Record<string, string>) {
  return Object.keys(q).length > 0 ? JSON.stringify(q, null, 2) : "{}";
}

export function RequestEditor({ workspaceId, collectionId, requestId }: Props) {
  const [request, setRequest] = useState<ApiRequest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Editable fields
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [url, setUrl] = useState("");
  const [headers, setHeaders] = useState("{}");
  const [queryParams, setQueryParams] = useState("{}");
  const [body, setBody] = useState("");

  // Saved snapshots for dirty tracking
  const [savedMethod, setSavedMethod] = useState<HttpMethod>("GET");
  const [savedUrl, setSavedUrl] = useState("");
  const [savedHeaders, setSavedHeaders] = useState("{}");
  const [savedBody, setSavedBody] = useState("");

  const [activeTab, setActiveTab] = useState<EditorTab>("params");

  // Send state
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [response, setResponse] = useState<RequestExecutionResponse | null>(null);

  // Save state
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [hasVersionConflict, setHasVersionConflict] = useState(false);
  const [serverRequest, setServerRequest] = useState<ApiRequest | null>(null);

  const isDirty =
    method !== savedMethod ||
    url !== savedUrl ||
    headers !== savedHeaders ||
    body !== savedBody;

  useEffect(() => {
    let cancelled = false;

    async function loadRequest() {
      setIsLoading(true);
      setLoadError(null);
      setRequest(null);
      setResponse(null);
      setSendError(null);
      setSaveError(null);
      setSaveSuccess(false);
      setHasVersionConflict(false);
      setServerRequest(null);

      try {
        const result = await requestService.getById(workspaceId, collectionId, requestId);
        if (!cancelled) {
          applyRequest(result);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Failed to load request.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void loadRequest();
    return () => { cancelled = true; };
  }, [workspaceId, collectionId, requestId]);

  function applyRequest(r: ApiRequest) {
    const h = serializeHeaders(r.headers);
    const q = serializeQueryParams(r.queryParams);
    const b = r.body ?? "";
    setRequest(r);
    setMethod(r.method);    setSavedMethod(r.method);
    setUrl(r.url);          setSavedUrl(r.url);
    setHeaders(h);          setSavedHeaders(h);
    setQueryParams(q);
    setBody(b);             setSavedBody(b);
    setActiveTab("params");
  }

  async function handleSend() {
    setSending(true);
    setSendError(null);
    setResponse(null);
    try {
      const res = await requestExecutionService.execute(workspaceId, collectionId, requestId);
      setResponse(res);
    } catch {
      setSendError("Request execution failed.");
    } finally {
      setSending(false);
    }
  }

  async function handleSave() {
    if (!request || !isDirty || isSaving) return;

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    setHasVersionConflict(false);
    setServerRequest(null);

    let parsedHeaders: Record<string, string>;
    let parsedQueryParams: Record<string, string>;

    try {
      const h = JSON.parse(headers);
      if (h === null || typeof h !== "object" || Array.isArray(h)) {
        throw new Error("Headers must be a JSON object.");
      }
      parsedHeaders = h as Record<string, string>;

      const q = JSON.parse(queryParams);
      if (q === null || typeof q !== "object" || Array.isArray(q)) {
        throw new Error("Query parameters must be a JSON object.");
      }
      parsedQueryParams = q as Record<string, string>;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Invalid JSON.");
      setIsSaving(false);
      return;
    }

    const payload: UpdateApiRequestRequest = {
      name: request.name,
      description: request.description ?? null,
      method,
      url,
      headers: parsedHeaders,
      queryParams: parsedQueryParams,
      body: body || null,
      bodyType: request.bodyType ?? null,
      formData: request.formData ?? null,
      folderId: request.folderId ?? null,
      summary: request.summary ?? null,
      documentation: request.documentation ?? null,
      isDeprecated: request.isDeprecated ?? false,
      deprecationMessage: request.deprecationMessage ?? null,
      expectedVersion: request.version,
    };

    try {
      const updated = await requestService.update(workspaceId, collectionId, requestId, payload);
      applyRequest(updated);
      setSaveSuccess(true);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setHasVersionConflict(true);
        setSaveError(
          "This request was modified by another teammate. Your local changes are preserved."
        );
      } else {
        setSaveError(
          error instanceof Error ? error.message : "Failed to save request."
        );
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleLoadLatest() {
    try {
      const latest = await requestService.getById(workspaceId, collectionId, requestId);
      setServerRequest(latest);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Failed to load the latest request."
      );
    }
  }

  if (isLoading) {
    return (
      <div className="re">
        <div className="re__empty">
          <span className="re__spinner" />
          <p className="re__empty-text">Loading…</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="re">
        <div className="re__error" role="alert">⚠ {loadError}</div>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="re">
        <div className="re__empty">
          <p className="re__empty-text">Request not found.</p>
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
          className={`re__save-btn${isDirty ? " re__save-btn--dirty" : ""}`}
          onClick={() => void handleSave()}
          disabled={!isDirty || isSaving}
        >
          {isSaving ? "Saving…" : "Save"}
        </button>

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

      {/* Banners */}
      {sendError && (
        <div className="re__error" role="alert">⚠ {sendError}</div>
      )}
      {saveError && (
        <div className="re__error" role="alert">⚠ {saveError}</div>
      )}
      {hasVersionConflict && (
        <div className="re__conflict" role="alert">
          <p>
            Another teammate saved a newer version of this request.
            Your current edits have not been discarded.
          </p>
          <button type="button" className="re__conflict-btn" onClick={() => void handleLoadLatest()}>
            Load latest version
          </button>
        </div>
      )}
      {serverRequest && (
        <div className="re__conflict" role="alert">
          <p>Latest server version: {serverRequest.version}</p>
          <button
            type="button"
            className="re__conflict-btn"
            onClick={() => {
              applyRequest(serverRequest);
              setServerRequest(null);
              setHasVersionConflict(false);
              setSaveError(null);
            }}
          >
            Discard my edits and use latest
          </button>
        </div>
      )}
      {saveSuccess && !isDirty && (
        <div className="re__success" role="status">✓ Saved.</div>
      )}

      {/* Request panel */}
      <div className={`re__panel${response ? " re__panel--split" : ""}`}>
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

      {/* Response */}
      <ResponseViewer response={response} />
    </div>
  );
}
