import "./RequestEditor.css";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import type { ApiRequest, HttpMethod } from "@apihub/types";
import type { RequestExecutionResponse, UpdateApiRequestRequest, ApiRequestFormDataItem, EnvironmentResponse, EnvironmentVariableResponse } from "@apihub/api-client";
import { ApiError } from "@apihub/api-client";
import { requestService, requestExecutionService, environmentService, environmentVariableService } from "../../lib/api";
import { conflictResolutionService } from "../../services/sync/conflict-resolution.service";
import { ConflictResolutionDialog, type LocalRequestSnapshot } from "../sync/ConflictResolutionDialog";
import { buildRequestUrl } from "../../lib/request-url";
import { supportsRequestBody, validateRequestConfiguration } from "../../lib/request-validation";
import { useRegisterShortcut } from "../../contexts/KeyboardShortcutsContext";
import { useWorkspaceSync } from "../../contexts/WorkspaceSyncContext";
import { useNetwork } from "../../contexts/NetworkContext";
import { useAuth } from "../../app/providers/AuthProvider";
import { cacheManager } from "../../cache/cache-manager";
import { OfflineBanner } from "../network/OfflineBanner";
import { ResponseViewer } from "./ResponseViewer";
import { KeyValueEditor, type KeyValueItem } from "./KeyValueEditor";
import { BodyEditor } from "./BodyEditor";
import { RequestHistoryPanel } from "./RequestHistoryPanel";
import { HighlightedUrlInput } from "./HighlightedUrlInput";

const METHODS: HttpMethod[] = [
  "GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS",
];

type EditorTab = "params" | "headers" | "body";

interface Props {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  onNavigateToEnvironments?: (envId?: string) => void;
}

export function RequestEditor({ workspaceId, collectionId, requestId, onNavigateToEnvironments }: Props) {
  const [request, setRequest] = useState<ApiRequest | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Environment state
  const [environments, setEnvironments] = useState<EnvironmentResponse[]>([]);
  const [activeEnvId, setActiveEnvId] = useState<string | null>(null);
  const [envVars, setEnvVars] = useState<Record<string, string>>({});
  const [envVarKeys, setEnvVarKeys] = useState<Set<string>>(new Set());
  const [envVarList, setEnvVarList] = useState<EnvironmentVariableResponse[]>([]);
  const [envPickerOpen, setEnvPickerOpen] = useState(false);
  const envPickerRef = useRef<HTMLDivElement>(null);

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
  const [isFetchingServerVersion, setIsFetchingServerVersion] = useState(false);
  const [serverRequest, setServerRequest] = useState<ApiRequest | null>(null);

  // Unsaved warning
  const [showUnsavedWarning, setShowUnsavedWarning] = useState(false);

  // History
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);

  // Real-time: teammate edited or deleted this request while it's open
  const [hasRealtimeUpdate, setHasRealtimeUpdate] = useState(false);
  const [isDeletedOnServer, setIsDeletedOnServer] = useState(false);
  const [contentCopied, setContentCopied] = useState(false);
  const isDirtyRef = useRef(false);
  // Track the latest applied version to reject out-of-order async responses
  const currentVersionRef = useRef<number | null>(null);

  // Offline / cache
  const { connectivityMode } = useNetwork();
  const { user } = useAuth();
  const isOffline = connectivityMode === "offline-readonly";
  const userId = user?.userId ?? "";

  // Sync subscription
  const { subscribe, trackSave } = useWorkspaceSync();

  // Refs so shortcut handlers always call the latest version of these fns
  // without needing to re-register on every render.
  const handleSaveRef = useRef<() => Promise<void>>(async () => {});
  const handleSendRef = useRef<() => Promise<void>>(async () => {});

  useRegisterShortcut(
    {
      id: "request-save",
      label: "Save Request",
      description: "Save the current request",
      keys: ["mod+s"],
      category: "requests",
      permitInInput: true,
      execute: () => void handleSaveRef.current(),
    },
    [],
  );

  useRegisterShortcut(
    {
      id: "request-send",
      label: "Execute Request",
      description: "Send the current request",
      keys: ["mod+enter"],
      category: "requests",
      permitInInput: true,
      execute: () => void handleSendRef.current(),
    },
    [],
  );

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
  const rawPreviewUrl = buildRequestUrl(url, queryParams);
  const resolvedPreviewUrl = resolveVariables(rawPreviewUrl, envVars);
  const hasUnresolvedVars = /\{\{[^}]+\}\}/.test(resolvedPreviewUrl);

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

  // Keep isDirtyRef current so the sync handler can read it without stale closure
  useEffect(() => { isDirtyRef.current = isDirty; });

  // Clear per-request state when navigating to a different request
  useEffect(() => {
    setHasRealtimeUpdate(false);
    setIsDeletedOnServer(false);
    setContentCopied(false);
    currentVersionRef.current = null;
  }, [requestId]);

  // Subscribe to real-time events for this specific request
  useEffect(() => {
    return subscribe((event) => {
      if (event.type === "RequestUpdated" && event.payload.requestId === requestId) {
        if (!isDirtyRef.current) {
          // No local edits — silently reload the latest, guarding against out-of-order responses
          requestService.getById(workspaceId, collectionId, requestId)
            .then((latest) => {
              // Drop this response if a newer version was already applied
              if (currentVersionRef.current !== null && latest.version <= currentVersionRef.current) return;
              applyRequest(latest);
              setHasRealtimeUpdate(false);
              if (userId) void cacheManager.saveFullRequest(userId, workspaceId, latest).catch(() => {/* non-critical */});
            })
            .catch(() => { setHasRealtimeUpdate(true); });
        } else {
          // User has unsaved edits — surface the concurrent-edit banner
          setHasRealtimeUpdate(true);
        }
      }
      if (event.type === "RequestDeleted" && event.payload.requestId === requestId) {
        setIsDeletedOnServer(true);
        if (userId) {
          conflictResolutionService.detectConflict({
            userId,
            workspaceId,
            resourceType: "request",
            resourceId: requestId,
            conflictType: "deleted_on_server",
            localVersion: currentVersionRef.current !== null ? String(currentVersionRef.current) : null,
            serverVersion: null,
          });
        }
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscribe, workspaceId, collectionId, requestId]);

  // Load environments + active env variables once per workspace
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const list = await environmentService.list(workspaceId);
        if (cancelled) return;
        setEnvironments(list.environments);
        const envId = list.activeEnvironmentId ?? null;
        setActiveEnvId(envId);
        if (envId) {
          const vars = await environmentVariableService.list(workspaceId, envId);
          if (!cancelled) {
            setEnvVarList(vars);
            setEnvVars(buildVarMap(vars));
            setEnvVarKeys(new Set(vars.map((v) => v.key)));
          }
        } else {
          setEnvVarList([]);
          setEnvVars({});
          setEnvVarKeys(new Set());
        }
      } catch {
        // env loading is best-effort; silently ignore
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [workspaceId]);

  // Close env picker on outside click
  useEffect(() => {
    if (!envPickerOpen) return;
    function handleClick(e: MouseEvent) {
      if (envPickerRef.current && !envPickerRef.current.contains(e.target as Node)) {
        setEnvPickerOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [envPickerOpen]);

  async function switchActiveEnv(envId: string | null) {
    setEnvPickerOpen(false);
    try {
      if (envId === null) {
        await environmentService.clearActive(workspaceId);
        setActiveEnvId(null);
        setEnvVarList([]);
        setEnvVars({});
        setEnvVarKeys(new Set());
      } else {
        await environmentService.setActive(workspaceId, { environmentId: envId });
        setActiveEnvId(envId);
        const vars = await environmentVariableService.list(workspaceId, envId);
        setEnvVarList(vars);
        setEnvVars(buildVarMap(vars));
        setEnvVarKeys(new Set(vars.map((v) => v.key)));
      }
    } catch {
      // silently ignore env switch errors — execution will surface them
    }
  }

  async function handleUpdateVariable(key: string, value: string) {
    if (!activeEnvId) return;
    const existing = envVarList.find((v) => v.key === key);
    if (existing) {
      const updated = await environmentVariableService.update(
        workspaceId, activeEnvId, existing.id,
        { key: existing.key, value, isSecret: existing.isSecret }
      );
      setEnvVarList((prev) => prev.map((v) => v.id === updated.id ? updated : v));
      setEnvVars((prev) => updated.isSecret ? prev : { ...prev, [updated.key]: updated.value ?? "" });
    } else {
      const created = await environmentVariableService.create(
        workspaceId, activeEnvId,
        { key, value, isSecret: false }
      );
      setEnvVarList((prev) => [...prev, created]);
      setEnvVars((prev) => ({ ...prev, [created.key]: created.value ?? "" }));
      setEnvVarKeys((prev) => new Set([...prev, created.key]));
    }
  }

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
      setIsFetchingServerVersion(false);
      setServerRequest(null);
      setIsDeletedOnServer(false);
      setContentCopied(false);
      setShowUnsavedWarning(false);

      if (isOffline) {
        try {
          const cached = userId
            ? await cacheManager.getFullRequest(userId, workspaceId, requestId)
            : null;
          if (!cancelled) {
            if (cached) {
              applyRequest(cached);
            } else {
              setLoadError("No cached version of this request is available.");
            }
          }
        } catch {
          if (!cancelled) setLoadError("Failed to load cached request.");
        } finally {
          if (!cancelled) setIsLoading(false);
        }
        return;
      }

      try {
        const result = await requestService.getById(workspaceId, collectionId, requestId);
        if (!cancelled) {
          applyRequest(result);
          if (userId) {
            void cacheManager.saveFullRequest(userId, workspaceId, result).catch(() => {/* non-critical */});
          }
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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceId, collectionId, requestId, isOffline]);

  function applyRequest(r: ApiRequest) {
    currentVersionRef.current = r.version;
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
    } catch (err) {
      const msg = err instanceof ApiError
        ? extractApiErrorMessage(err)
        : err instanceof Error ? err.message : "Request execution failed.";
      setSendError(msg);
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
      trackSave(requestId);
      applyRequest(updated);
      setSaveSuccess(true);
      setHasRealtimeUpdate(false);
      if (userId) void cacheManager.saveFullRequest(userId, workspaceId, updated).catch(() => {/* non-critical */});
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setHasVersionConflict(true);
        setSaveError(null);
        // Auto-fetch the server version so the conflict dialog has full info immediately
        setIsFetchingServerVersion(true);
        let fetchedServerVersion: string | null = null;
        try {
          const latest = await requestService.getById(workspaceId, collectionId, requestId);
          setServerRequest(latest);
          fetchedServerVersion = String(latest.version);
        } catch {
          // server version unavailable — show dialog without server details
        } finally {
          setIsFetchingServerVersion(false);
        }
        if (userId) {
          conflictResolutionService.detectConflict({
            userId,
            workspaceId,
            resourceType: "request",
            resourceId: requestId,
            conflictType: "version_mismatch",
            localVersion: String(request.version),
            serverVersion: fetchedServerVersion,
          });
        }
      } else {
        setSaveError(
          error instanceof Error ? error.message : "Failed to save request."
        );
      }
    } finally {
      setIsSaving(false);
    }
  }

  // Keep refs current so shortcut handlers always call the latest closures.
  handleSaveRef.current = handleSave;
  handleSendRef.current = handleSend;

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
        <div className="re__error" role="alert"><AlertTriangle size={14} /> {loadError}</div>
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
      {isOffline && <OfflineBanner cachedAt={null} />}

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

        <HighlightedUrlInput
          value={url}
          onChange={setUrl}
          onKeyDown={(e) => { if (e.key === "Enter") void handleSend(); }}
          envVars={envVars}
          envVarKeys={envVarKeys}
          activeEnvId={activeEnvId}
          placeholder="https://api.example.com/endpoint"
          onUpdateVariable={(k, v) => handleUpdateVariable(k, v)}
          onNavigateToEnvironments={onNavigateToEnvironments}
        />

        <button
          type="button"
          className={`re__save-btn${isDirty ? " re__save-btn--dirty" : ""}`}
          onClick={() => void handleSave()}
          disabled={isOffline || !isDirty || isSaving || Boolean(configurationError)}
          title={isOffline ? "Saving unavailable in offline mode" : undefined}
        >
          {isSaving ? "Saving…" : "Save"}
        </button>

        <button
          type="button"
          className="re__send-btn"
          onClick={() => void handleSend()}
          disabled={isOffline || sending || isLoading || !request}
          title={isOffline ? "Request execution unavailable in offline mode" : undefined}
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>

      {/* Environment picker */}
      <div className="re__env-bar" ref={envPickerRef}>
        <span className="re__env-label">ENV</span>
        <button
          type="button"
          className={`re__env-pill${activeEnvId ? " re__env-pill--active" : " re__env-pill--none"}`}
          onClick={() => { if (!isOffline) setEnvPickerOpen((v) => !v); }}
          disabled={isOffline}
          title={isOffline ? "Environment switching unavailable in offline mode" : "Click to change active environment"}
        >
          <span className="re__env-dot" />
          {activeEnvId
            ? (environments.find((e) => e.id === activeEnvId)?.name ?? "Unknown")
            : "No environment"}
          <span className="re__env-chevron">▾</span>
        </button>

        {envPickerOpen && (
          <div className="re__env-dropdown">
            <button
              type="button"
              className={`re__env-option${activeEnvId === null ? " re__env-option--active" : ""}`}
              onClick={() => void switchActiveEnv(null)}
            >
              None
            </button>
            {environments.map((env) => (
              <button
                key={env.id}
                type="button"
                className={`re__env-option${activeEnvId === env.id ? " re__env-option--active" : ""}`}
                onClick={() => void switchActiveEnv(env.id)}
              >
                {env.name}
              </button>
            ))}
            {environments.length === 0 && (
              <span className="re__env-option re__env-option--empty">No environments yet</span>
            )}
          </div>
        )}
      </div>

      {/* Resolved URL preview */}
      <div className="re__url-preview">
        <span className="re__url-preview-label">
          {activeEnvId ? "Resolved URL" : "Preview URL"}
        </span>
        <code className={`re__url-preview-value${hasUnresolvedVars ? " re__url-preview-value--warn" : ""}`}>
          {resolvedPreviewUrl}
        </code>
        {hasUnresolvedVars && (
          <span className="re__url-preview-hint">
            {activeEnvId
              ? "Some variables are not defined in the active environment."
              : "Select an environment to resolve {{variables}}."}
          </span>
        )}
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

      {/* Teammate made a concurrent edit while this request is open */}
      {hasRealtimeUpdate && !isDeletedOnServer && (
        <div className="re__conflict" role="alert">
          <p>A teammate updated this request. Your unsaved edits are preserved.</p>
          <div className="re__conflict-actions">
            <button
              type="button"
              className="re__conflict-btn"
              onClick={() => {
                requestService.getById(workspaceId, collectionId, requestId)
                  .then((latest) => { applyRequest(latest); setHasRealtimeUpdate(false); })
                  .catch(() => {/* ignore */});
              }}
            >
              Reload latest
            </button>
            <button
              type="button"
              className="re__conflict-btn re__conflict-btn--secondary"
              onClick={() => setHasRealtimeUpdate(false)}
            >
              Keep my changes
            </button>
          </div>
        </div>
      )}

      {/* Server-side deletion warning — preserve unsaved content before dismissing */}
      {isDeletedOnServer && (
        <div className="re__conflict" role="alert">
          <p>
            This request was deleted on the server.
            {isDirty && " Your unsaved edits are shown below — copy them before dismissing."}
          </p>
          {isDirty && (
            <button
              type="button"
              className="re__conflict-btn"
              onClick={() => {
                const snapshot: LocalRequestSnapshot = {
                  method,
                  url,
                  headers: Object.fromEntries(
                    headers.filter((h) => h.enabled && h.key.trim()).map((h) => [h.key.trim(), h.value]),
                  ),
                  bodyType,
                  body: bodyType === "none" ? null : body,
                  version: request?.version ?? null,
                };
                void navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2)).then(() => setContentCopied(true));
              }}
            >
              {contentCopied ? "Copied!" : "Copy my content to clipboard"}
            </button>
          )}
          <button
            type="button"
            className="re__conflict-btn re__conflict-btn--secondary"
            onClick={() => { setIsDeletedOnServer(false); setHasRealtimeUpdate(false); }}
            disabled={isDirty && !contentCopied}
            title={isDirty && !contentCopied ? "Copy your content first" : undefined}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Version conflict dialog — replaces old inline banners */}
      {hasVersionConflict && (
        <ConflictResolutionDialog
          resourceName={request?.name ?? "Request"}
          resourceType="Request"
          conflictType="version_mismatch"
          localSnapshot={{
            method,
            url,
            headers: Object.fromEntries(
              headers.filter((h) => h.enabled && h.key.trim()).map((h) => [h.key.trim(), h.value]),
            ),
            bodyType,
            body: bodyType === "none" ? null : body,
            version: request?.version ?? null,
          }}
          serverRequest={serverRequest}
          loadingServer={isFetchingServerVersion}
          onLoadServer={() => {
            if (serverRequest) {
              applyRequest(serverRequest);
              setServerRequest(null);
              setHasVersionConflict(false);
              setSaveError(null);
              if (userId) conflictResolutionService.clearResolvedConflicts(userId);
            }
          }}
          onKeepLocal={() => {
            setHasVersionConflict(false);
            if (userId) conflictResolutionService.clearResolvedConflicts(userId);
          }}
        />
      )}

      {sendError && (
        <div className="re__error" role="alert"><AlertTriangle size={14} /> {sendError}</div>
      )}
      {saveError && (
        <div className="re__error" role="alert"><AlertTriangle size={14} /> {saveError}</div>
      )}
      {configurationError && (
        <div className="re__error" role="alert"><AlertTriangle size={14} /> {configurationError}</div>
      )}
      {saveSuccess && !isDirty && (
        <div className="re__success" role="status"><Check size={14} /> Saved.</div>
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

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractApiErrorMessage(err: ApiError): string {
  const d = err.details as Record<string, unknown> | null | undefined;
  if (!d) return err.message;
  const nested = d["error"] as Record<string, unknown> | undefined;
  if (nested?.["message"]) return String(nested["message"]);
  if (d["message"]) return String(d["message"]);
  return err.message;
}

function buildVarMap(vars: EnvironmentVariableResponse[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const v of vars) {
    if (!v.isSecret && v.value) {
      map[v.key] = v.value;
    }
  }
  return map;
}

function resolveVariables(text: string, vars: Record<string, string>): string {
  if (!text.includes("{{")) return text;
  return text.replace(/\{\{([^}]+)\}\}/g, (match, key: string) => {
    const trimmed = key.trim();
    return Object.prototype.hasOwnProperty.call(vars, trimmed) ? vars[trimmed] : match;
  });
}
