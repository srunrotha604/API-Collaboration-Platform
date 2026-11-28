import "./RequestEditor.css";
import { useEffect, useState } from "react";
import type { ApiRequest, HttpMethod } from "@apihub/types";
import type { RequestExecutionResponse, UpdateApiRequestRequest, ApiRequestFormDataItem } from "@apihub/api-client";
import { ApiError } from "@apihub/api-client";
import { requestService, requestExecutionService } from "../../lib/api";
import { buildRequestUrl } from "../../lib/request-url";
import { supportsRequestBody, validateRequestConfiguration } from "../../lib/request-validation";
import { ResponseViewer } from "./ResponseViewer";
import { KeyValueEditor, type KeyValueItem } from "./KeyValueEditor";
import { BodyEditor } from "./BodyEditor";
import { RequestHistoryPanel } from "./RequestHistoryPanel";

const METHODS: HttpMethod[] = [
  "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS",
];

type EditorTab = "params" | "headers" | "body";

interface Props {
  workspaceId: string;
  collectionId: string;
  requestId: string;
}

export function RequestEditor({ workspaceId, collectionId, requestId }: Props) {
  const [request, setRequest] = useState<ApiRequest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Editable fields
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [url, setUrl] = useState("");
  const [headers, setHeaders] = useState<KeyValueItem[]>([]);
  const [queryParams, setQueryParams] = useState<KeyValueItem[]>([]);
  const [bodyType, setBodyType] = useState<string | null>("none");
  const [body, setBody] = useState("");
  const [formData, setFormData] = useState<ApiRequestFormDataItem[]>([]);

  // Saved snapshots for dirty tracking
  const [savedMethod, setSavedMethod] = useState<HttpMethod>("GET");
  const [savedUrl, setSavedUrl] = useState("");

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

  // Unsaved warning
  const [showUnsavedWarning, setShowUnsavedWarning] = useState(false);

  // History
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  const originalHeaders = JSON.stringify(
    Object.entries(request?.headers ?? {}).sort()
  );
  const currentHeaders = JSON.stringify(
    Object.entries(
      Object.fromEntries(
        headers
          .filter((item) => item.enabled && item.key.trim())
          .map((item) => [item.key.trim(), item.value])
      )
    ).sort()
  );

  const originalQueryParams = JSON.stringify(
    Object.entries(request?.queryParams ?? {}).sort()
  );
  const currentQueryParams = JSON.stringify(
    Object.entries(
      Object.fromEntries(
        queryParams
          .filter((p) => p.enabled && p.key.trim())
          .map((p) => [p.key.trim(), p.value])
      )
    ).sort()
  );

  const bodySupported = supportsRequestBody(method);
  const configurationError = validateRequestConfiguration(method, bodyType, body);
  const previewUrl = buildRequestUrl(url, queryParams);

  const bodyIsDirty =
    bodyType !== (request?.bodyType ?? "none") ||
    body !== (request?.body ?? "") ||
    JSON.stringify(formData) !== JSON.stringify(request?.formData ?? []);

  const isDirty =
    method !== savedMethod ||
    url !== savedUrl ||
    originalHeaders !== currentHeaders ||
    originalQueryParams !== currentQueryParams ||
    bodyIsDirty;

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
      setShowUnsavedWarning(false);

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
    setRequest(r);
    setMethod(r.method);  setSavedMethod(r.method);
    setUrl(r.url);        setSavedUrl(r.url);
    setHeaders(
      Object.entries(r.headers ?? {}).map(([key, value]) => ({
        id: crypto.randomUUID(),
        key,
        value,
        enabled: true,
      }))
    );
    setQueryParams(
      Object.entries(r.queryParams ?? {}).map(([key, value]) => ({
        id: crypto.randomUUID(),
        key,
        value,
        enabled: true,
      }))
    );
    setBodyType(r.bodyType ?? "none");
    setBody(r.body ?? "");
    setFormData(r.formData ?? []);
    setActiveTab("params");
    setShowUnsavedWarning(false);
  }

  async function handleSend() {
    if (!request || sending) return;

    if (isDirty) {
      setShowUnsavedWarning(true);
      return;
    }

    setShowUnsavedWarning(false);
    setSending(true);
    setSendError(null);
    setResponse(null);
    try {
      const res = await requestExecutionService.execute(workspaceId, collectionId, requestId);
      setResponse(res);
      setHistoryRefreshKey((k) => k + 1);
    } catch {
      setSendError("Request execution failed.");
    } finally {
      setSending(false);
    }
  }

  async function handleSave() {
    if (!request || !isDirty || isSaving) return;

    if (configurationError) {
      setSaveError(configurationError);
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    setHasVersionConflict(false);
    setServerRequest(null);

    const payload: UpdateApiRequestRequest = {
      name: request.name,
      description: request.description ?? null,
      method,
      url,
      headers: Object.fromEntries(
        headers
          .filter((item) => item.enabled && item.key.trim())
          .map((item) => [item.key.trim(), item.value])
      ),
      queryParams: Object.fromEntries(
        queryParams
          .filter((p) => p.enabled && p.key.trim())
          .map((p) => [p.key.trim(), p.value])
      ),
      bodyType,
      body: bodyType === "none" ? null : body,
      formData: bodyType === "form-data" ? formData : null,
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
          disabled={!isDirty || isSaving || Boolean(configurationError)}
        >
          {isSaving ? "Saving…" : "Save"}
        </button>

        <button
          type="button"
          className="re__send-btn"
          onClick={() => void handleSend()}
          disabled={sending || isLoading || !request}
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>

      {/* Resolved URL preview */}
      <div className="re__url-preview">
        <span className="re__url-preview-label">Resolved URL</span>
        <code className="re__url-preview-value">{previewUrl}</code>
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
      {configurationError && (
        <div className="re__error" role="alert">⚠ {configurationError}</div>
      )}
      {saveSuccess && !isDirty && (
        <div className="re__success" role="status">✓ Saved.</div>
      )}
      {showUnsavedWarning && (
        <div className="re__unsaved-warning" role="alert">
          <p>You have unsaved changes. Save your request before executing it.</p>
          <div className="re__unsaved-warning-actions">
            <button
              type="button"
              className="re__unsaved-warning-btn re__unsaved-warning-btn--dismiss"
              onClick={() => setShowUnsavedWarning(false)}
            >
              Dismiss
            </button>
            <button
              type="button"
              className="re__unsaved-warning-btn re__unsaved-warning-btn--save"
              onClick={() => void handleSave()}
              disabled={isSaving}
            >
              {isSaving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      )}

      {/* Scrollable content area */}
      <div className="re__scroll">

      {/* Request panel */}
      <div className={`re__panel${response ? " re__panel--split" : ""}`}>
        {activeTab === "params" && (
          <KeyValueEditor
            value={queryParams}
            onChange={setQueryParams}
            keyPlaceholder="Parameter"
            valuePlaceholder="Value"
            addLabel="Add parameter"
          />
        )}

        {activeTab === "headers" && (
          <KeyValueEditor
            value={headers}
            onChange={setHeaders}
            keyPlaceholder="Header"
            valuePlaceholder="Value"
            addLabel="Add header"
          />
        )}

        {activeTab === "body" && (
          bodySupported ? (
            <BodyEditor
              bodyType={bodyType}
              body={body}
              formData={formData}
              onBodyTypeChange={setBodyType}
              onBodyChange={setBody}
              onFormDataChange={setFormData}
            />
          ) : (
            <p className="re__notice">
              {method} requests are configured without a request body.
              Select another HTTP method to edit the body.
            </p>
          )
        )}
      </div>

      {/* Response */}
      <ResponseViewer response={response} />

      {/* Execution history */}
      <RequestHistoryPanel
        workspaceId={workspaceId}
        collectionId={collectionId}
        requestId={requestId}
        refreshKey={historyRefreshKey}
      />

      </div> {/* end re__scroll */}
    </div>
  );
}
