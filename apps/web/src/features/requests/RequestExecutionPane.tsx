"use client";

import "./RequestExecutionPane.css";
import { useState, useEffect, useCallback, useRef } from "react";
import type { ApiRequest, HttpMethod, RequestBodyType } from "@apihub/types";
import type { RequestExecutionResponse, EnvironmentResponse, EnvironmentVariableResponse } from "@apihub/api-client";
import { requestService, requestExecutionService, environmentService, environmentVariableService } from "@/lib/api";
import { HighlightedUrlInput } from "./HighlightedUrlInput";

// ── Constants ──────────────────────────────────────────────────────────────

const METHOD_COLOR: Record<string, string> = {
  GET: "#10b981", POST: "#f59e0b", PUT: "#6366f1",
  PATCH: "#8b5cf6", DELETE: "#ef4444", HEAD: "#64748b", OPTIONS: "#94a3b8",
};
const HTTP_METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
const BODY_TYPES: { value: RequestBodyType; label: string }[] = [
  { value: "none", label: "None" },
  { value: "json", label: "JSON" },
  { value: "raw", label: "Raw" },
  { value: "form-data", label: "Form Data" },
  { value: "x-www-form-urlencoded", label: "URL Encoded" },
];
const PREVIEW_LIMIT = 1_048_576;

// ── Types ──────────────────────────────────────────────────────────────────

type ReqTab = "params" | "headers" | "body" | "auth";
type ResTab = "body" | "headers" | "cookies" | "details";
type AuthType = "none" | "bearer" | "basic" | "api-key";

interface KVPair { id: string; key: string; value: string; enabled: boolean; }
interface ParsedCookie { name: string; value: string; attrs: string; }

interface Props {
  workspaceId: string;
  collectionId: string;
  requestId: string;
  requestName: string;
  method: string;
  url: string;
  collectionName: string;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function uid() { return Math.random().toString(36).slice(2, 10); }

function kvFromRecord(rec: Record<string, string> | null | undefined): KVPair[] {
  if (!rec) return [];
  return Object.entries(rec).map(([key, value]) => ({ id: uid(), key, value, enabled: true }));
}

function kvToRecord(pairs: KVPair[]): Record<string, string> {
  const rec: Record<string, string> = {};
  for (const p of pairs) { if (p.enabled && p.key.trim()) rec[p.key.trim()] = p.value; }
  return rec;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
}

function tryFormatJson(raw: string): string {
  try { return JSON.stringify(JSON.parse(raw), null, 2); } catch { return raw; }
}

function parseCookies(headers: Record<string, string[]>): ParsedCookie[] {
  const raw = headers["set-cookie"] ?? headers["Set-Cookie"] ?? [];
  return raw.map(h => {
    const [nameVal, ...rest] = h.split(";");
    const eq = nameVal.indexOf("=");
    return {
      name: eq >= 0 ? nameVal.slice(0, eq).trim() : nameVal.trim(),
      value: eq >= 0 ? nameVal.slice(eq + 1).trim() : "",
      attrs: rest.join(";").trim(),
    };
  });
}

function resolveVariables(text: string, vars: Record<string, string>): string {
  if (!text.includes("{{")) return text;
  return text.replace(/\{\{([^}]+)\}\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key.trim()) ? vars[key.trim()] : match
  );
}

function buildVarMap(vars: EnvironmentVariableResponse[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const v of vars) { if (!v.isSecret && v.value) map[v.key] = v.value; }
  return map;
}

type JsonToken = { type: "key" | "str" | "num" | "bool" | "null" | "punct" | "ws"; text: string };

function tokenizeJson(text: string): JsonToken[] {
  const tokens: JsonToken[] = [];
  const re = /("(?:[^"\\]|\\.)*")|(true|false)|(null)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}\[\],:])|(\s+)/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) tokens.push({ type: "ws", text: text.slice(last, m.index) });
    if (m[1]) {
      const after = text.slice(m.index + m[0].length).trimStart();
      tokens.push({ type: after.startsWith(":") ? "key" : "str", text: m[1] });
    } else if (m[2]) tokens.push({ type: "bool", text: m[2] });
    else if (m[3]) tokens.push({ type: "null", text: m[3] });
    else if (m[4]) tokens.push({ type: "num", text: m[4] });
    else if (m[5]) tokens.push({ type: "punct", text: m[5] });
    else tokens.push({ type: "ws", text: m[6] });
    last = m.index + m[0].length;
  }
  if (last < text.length) tokens.push({ type: "ws", text: text.slice(last) });
  return tokens;
}

// ── Sub-components ─────────────────────────────────────────────────────────

function KVEditor({ pairs, onChange, placeholder = "value" }: {
  pairs: KVPair[];
  onChange: (p: KVPair[]) => void;
  placeholder?: string;
}) {
  function update(id: string, field: keyof KVPair, val: string | boolean) {
    onChange(pairs.map(p => p.id === id ? { ...p, [field]: val } : p));
  }
  function remove(id: string) { onChange(pairs.filter(p => p.id !== id)); }
  function add() { onChange([...pairs, { id: uid(), key: "", value: "", enabled: true }]); }

  return (
    <div className="rp-kv">
      {pairs.map(p => (
        <div key={p.id} className="rp-kv-row">
          <input type="checkbox" className="rp-kv-row__check" checked={p.enabled}
            onChange={e => update(p.id, "enabled", e.target.checked)} aria-label="Enable" />
          <input className="rp-kv-row__input" placeholder="key" value={p.key}
            onChange={e => update(p.id, "key", e.target.value)} />
          <input className="rp-kv-row__input" placeholder={placeholder} value={p.value}
            onChange={e => update(p.id, "value", e.target.value)} />
          <button type="button" className="rp-kv-remove" onClick={() => remove(p.id)} aria-label="Remove">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      ))}
      <button type="button" className="rp-kv-add" onClick={add}>+ Add</button>
    </div>
  );
}

function JsonHighlight({ text }: { text: string }) {
  const tokens = tokenizeJson(text);
  return (
    <code>
      {tokens.map((t, i) => (
        <span key={i} className={t.type !== "ws" && t.type !== "punct" ? `rp-json-${t.type}` : undefined}>
          {t.text}
        </span>
      ))}
    </code>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export function RequestExecutionPane({
  workspaceId, collectionId, requestId, requestName, method, url, collectionName,
}: Props) {
  // Loading
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedReq, setLoadedReq] = useState<ApiRequest | null>(null);

  // Edit state
  const [editUrl, setEditUrl] = useState(url);
  const [editMethod, setEditMethod] = useState<HttpMethod>(method as HttpMethod);
  const [queryParams, setQueryParams] = useState<KVPair[]>([]);
  const [reqHeaders, setReqHeaders] = useState<KVPair[]>([]);
  const [bodyType, setBodyType] = useState<RequestBodyType>("none");
  const [bodyContent, setBodyContent] = useState("");
  const [formDataPairs, setFormDataPairs] = useState<KVPair[]>([]);
  const [authType, setAuthType] = useState<AuthType>("none");
  const [authToken, setAuthToken] = useState("");
  const [authUser, setAuthUser] = useState("");
  const [authPass, setAuthPass] = useState("");
  const [authKeyName, setAuthKeyName] = useState("X-API-Key");
  const [authKey, setAuthKey] = useState("");
  const [authKeyIn, setAuthKeyIn] = useState<"header" | "query">("header");

  // Environment state
  const [environments, setEnvironments] = useState<EnvironmentResponse[]>([]);
  const [activeEnvId, setActiveEnvId] = useState<string | null>(null);
  const [envVars, setEnvVars] = useState<Record<string, string>>({});
  const [envVarKeys, setEnvVarKeys] = useState<Set<string>>(new Set());
  const [envVarList, setEnvVarList] = useState<EnvironmentVariableResponse[]>([]);
  const [envPickerOpen, setEnvPickerOpen] = useState(false);
  const envPickerRef = useRef<HTMLDivElement>(null);

  // Dirty / save
  const [isDirty, setIsDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Execution
  const [executing, setExecuting] = useState(false);
  const [abortCtrl, setAbortCtrl] = useState<AbortController | null>(null);
  const [execError, setExecError] = useState<string | null>(null);
  const [response, setResponse] = useState<RequestExecutionResponse | null>(null);

  // UI
  const [activeReqTab, setActiveReqTab] = useState<ReqTab>("params");
  const [activeResTab, setActiveResTab] = useState<ResTab>("body");
  const [viewMode, setViewMode] = useState<"pretty" | "raw">("pretty");
  const [copied, setCopied] = useState(false);
  const [showAuthPass, setShowAuthPass] = useState(false);

  // ── Load request ───────────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setIsDirty(false);
    setResponse(null);
    setExecError(null);

    requestService.getById(workspaceId, collectionId, requestId).then(req => {
      if (cancelled) return;
      setLoadedReq(req);
      setEditUrl(req.url);
      setEditMethod(req.method);
      setQueryParams(kvFromRecord(req.queryParams));
      setBodyType(req.bodyType ?? "none");
      setBodyContent(req.body ?? "");
      setFormDataPairs((req.formData ?? []).map(fd => ({
        id: uid(), key: fd.key, value: fd.value ?? "", enabled: true,
      })));
      const { type, token, user, pass, keyName, key: keyVal, keyIn, rest } = detectAuth(req.headers);
      setAuthType(type);
      setAuthToken(token);
      setAuthUser(user);
      setAuthPass(pass);
      setAuthKeyName(keyName || "X-API-Key");
      setAuthKey(keyVal);
      setAuthKeyIn(keyIn);
      setReqHeaders(kvFromRecord(rest));
    }).catch(err => {
      if (cancelled) return;
      setLoadError(err instanceof Error ? err.message : "Failed to load request.");
    }).finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [workspaceId, collectionId, requestId]);

  // ── Load environments ──────────────────────────────────────────────────

  useEffect(() => {
    let cancelled = false;
    environmentService.list(workspaceId).then(async list => {
      if (cancelled) return;
      setEnvironments(list.environments);
      const envId = list.activeEnvironmentId ?? null;
      setActiveEnvId(envId);
      if (envId) {
        const vars = await environmentVariableService.list(workspaceId, envId);
        if (!cancelled) {
          setEnvVarList(vars);
          setEnvVars(buildVarMap(vars));
          setEnvVarKeys(new Set(vars.map(v => v.key)));
        }
      }
    }).catch(() => { /* env load is best-effort */ });
    return () => { cancelled = true; };
  }, [workspaceId]);

  // ── Close env picker on outside click ─────────────────────────────────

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

  // ── Env switch ─────────────────────────────────────────────────────────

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
        setEnvVarKeys(new Set(vars.map(v => v.key)));
      }
    } catch { /* silently ignore */ }
  }

  // ── Update variable from inline popup ─────────────────────────────────

  async function handleUpdateVariable(key: string, value: string) {
    if (!activeEnvId) return;
    const existing = envVarList.find(v => v.key === key);
    if (existing) {
      const updated = await environmentVariableService.update(
        workspaceId, activeEnvId, existing.id,
        { key: existing.key, value, isSecret: existing.isSecret }
      );
      setEnvVarList(prev => prev.map(v => v.id === updated.id ? updated : v));
      if (!updated.isSecret) {
        setEnvVars(prev => ({ ...prev, [updated.key]: updated.value ?? "" }));
      }
    } else {
      const created = await environmentVariableService.create(
        workspaceId, activeEnvId,
        { key, value, isSecret: false }
      );
      setEnvVarList(prev => [...prev, created]);
      setEnvVars(prev => ({ ...prev, [created.key]: created.value ?? "" }));
      setEnvVarKeys(prev => new Set([...prev, created.key]));
    }
  }

  // ── Dirty tracking ─────────────────────────────────────────────────────

  const markDirty = useCallback(() => { setIsDirty(true); setSaveError(null); }, []);

  // ── Save ───────────────────────────────────────────────────────────────

  const doSave = useCallback(async (): Promise<boolean> => {
    if (!loadedReq) return false;
    setSaving(true);
    setSaveError(null);
    try {
      const authHeaders = buildAuthHeaders(authType, authToken, authUser, authPass, authKeyName, authKey, authKeyIn);
      const allHeaders = { ...kvToRecord(reqHeaders), ...authHeaders };
      const updated = await requestService.update(workspaceId, collectionId, requestId, {
        name: loadedReq.name,
        description: loadedReq.description,
        method: editMethod,
        url: editUrl,
        headers: Object.keys(allHeaders).length > 0 ? allHeaders : null,
        queryParams: queryParams.some(p => p.key) ? kvToRecord(queryParams) : null,
        body: bodyType === "none" ? null : bodyContent || null,
        bodyType: bodyType === "none" ? null : bodyType,
        formData: (bodyType === "form-data" || bodyType === "x-www-form-urlencoded")
          ? formDataPairs.filter(p => p.key).map(p => ({ key: p.key, value: p.value, type: "text", fileId: null, fileName: null, contentType: null }))
          : null,
        folderId: loadedReq.folderId,
        summary: loadedReq.summary,
        documentation: loadedReq.documentation,
        isDeprecated: loadedReq.isDeprecated,
        deprecationMessage: loadedReq.deprecationMessage,
        expectedVersion: loadedReq.version,
      });
      setLoadedReq(updated);
      setIsDirty(false);
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Save failed.");
      return false;
    } finally {
      setSaving(false);
    }
  }, [loadedReq, workspaceId, collectionId, requestId, editMethod, editUrl, queryParams, reqHeaders,
      bodyType, bodyContent, formDataPairs, authType, authToken, authUser, authPass, authKeyName, authKey, authKeyIn]);

  // ── Send ───────────────────────────────────────────────────────────────

  async function handleSend() {
    if (executing) return;
    if (isDirty) { const ok = await doSave(); if (!ok) return; }
    const ctrl = new AbortController();
    setAbortCtrl(ctrl);
    setExecuting(true);
    setExecError(null);
    try {
      const result = await requestExecutionService.execute(workspaceId, collectionId, requestId, ctrl.signal);
      setResponse(result);
      setActiveResTab("body");
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setExecError(err instanceof Error ? err.message : "Execution failed.");
    } finally {
      setAbortCtrl(null);
      setExecuting(false);
    }
  }

  function handleCancel() {
    abortCtrl?.abort();
    setAbortCtrl(null);
    setExecuting(false);
  }

  function handleCopy() {
    navigator.clipboard.writeText(response?.responseBody ?? "").then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  }

  // ── Derived response data ──────────────────────────────────────────────

  const rawBody = response?.responseBody ?? "";
  const truncated = rawBody.length > PREVIEW_LIMIT;
  const displayBody = truncated ? rawBody.slice(0, PREVIEW_LIMIT) : rawBody;
  const prettyBody = displayBody ? tryFormatJson(displayBody) : "";
  const isJson = displayBody ? (() => { try { JSON.parse(displayBody); return true; } catch { return false; } })() : false;

  const statusClass = (() => {
    if (!response?.statusCode) return response && !response.isSuccessful ? "rp-status--error" : "";
    if (response.statusCode < 300) return "rp-status--success";
    if (response.statusCode < 400) return "rp-status--redirect";
    if (response.statusCode < 500) return "rp-status--warning";
    return "rp-status--error";
  })();

  const cookies = response ? parseCookies(response.responseHeaders) : [];
  const headerCount = response ? Object.keys(response.responseHeaders).length : 0;

  // Resolved URL for preview
  const resolvedPreviewUrl = resolveVariables(editUrl, envVars);
  const hasUnresolvedVars = /\{\{[^}]+\}\}/.test(resolvedPreviewUrl);
  const activeEnvName = environments.find(e => e.id === activeEnvId)?.name;

  // ── Render ─────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="rp-root">
        <div className="rp-empty rp-empty--loading">
          <div className="rp-spinner-lg" aria-label="Loading request…" />
          <p>Loading…</p>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rp-root">
        <div className="rp-exec-error" role="alert" style={{ margin: "20px" }}>{loadError}</div>
      </div>
    );
  }

  return (
    <div className="rp-root">
      {/* ── Toolbar: name + save ── */}
      <div className="rp-header">
        <div className="rp-header__info">
          <span className="rp-method" style={{ color: METHOD_COLOR[editMethod] ?? "#64748b" }}>
            {editMethod}
          </span>
          <span className="rp-name">{requestName}</span>
          {isDirty && <span className="rp-dirty-badge">Unsaved</span>}
        </div>
        <div className="rp-header__actions">
          {saveError && <span className="rp-save-error">{saveError}</span>}
          <button
            type="button"
            className={`rp-save-btn${isDirty ? " rp-save-btn--active" : ""}`}
            onClick={() => void doSave()}
            disabled={saving || !isDirty}
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {/* ── URL bar: method + HighlightedUrlInput + send/cancel ── */}
      <div className="rp-url-row">
        <select
          className="rp-method-select"
          value={editMethod}
          style={{ color: METHOD_COLOR[editMethod] ?? "#64748b" }}
          onChange={e => { setEditMethod(e.target.value as HttpMethod); markDirty(); }}
        >
          {HTTP_METHODS.map(m => (
            <option key={m} value={m} style={{ color: METHOD_COLOR[m] }}>{m}</option>
          ))}
        </select>

        <HighlightedUrlInput
          value={editUrl}
          onChange={v => { setEditUrl(v); markDirty(); }}
          onKeyDown={e => { if (e.key === "Enter") void handleSend(); }}
          envVars={envVars}
          envVarKeys={envVarKeys}
          activeEnvId={activeEnvId}
          placeholder="https://api.example.com/endpoint"
          onUpdateVariable={handleUpdateVariable}
        />

        {executing ? (
          <button type="button" className="rp-cancel-btn" onClick={handleCancel}>
            <span className="rp-send-btn__spinner" aria-hidden="true" />
            Cancel
          </button>
        ) : (
          <button type="button" className="rp-send-btn" onClick={() => void handleSend()}>
            Send
          </button>
        )}
      </div>

      {/* ── Environment selector bar ── */}
      <div className="rp-env-bar" ref={envPickerRef}>
        <span className="rp-env-label">ENV</span>
        <button
          type="button"
          className={`rp-env-pill${activeEnvId ? " rp-env-pill--active" : " rp-env-pill--none"}`}
          onClick={() => setEnvPickerOpen(v => !v)}
        >
          <span className="rp-env-dot" />
          {activeEnvName ?? "No environment"}
          <span className="rp-env-chevron">▾</span>
        </button>

        {envPickerOpen && (
          <div className="rp-env-dropdown">
            <button
              type="button"
              className={`rp-env-option${activeEnvId === null ? " rp-env-option--active" : ""}`}
              onClick={() => void switchActiveEnv(null)}
            >
              None
            </button>
            {environments.map(env => (
              <button
                key={env.id}
                type="button"
                className={`rp-env-option${activeEnvId === env.id ? " rp-env-option--active" : ""}`}
                onClick={() => void switchActiveEnv(env.id)}
              >
                {env.name}
              </button>
            ))}
            {environments.length === 0 && (
              <span className="rp-env-option rp-env-option--empty">No environments yet</span>
            )}
          </div>
        )}
      </div>

      {/* ── Resolved URL preview (only when URL contains variables) ── */}
      {editUrl.includes("{{") && (
        <div className="rp-url-preview">
          <span className="rp-url-preview__label">
            {activeEnvId ? "Resolved" : "Preview"}
          </span>
          <code className={`rp-url-preview__value${hasUnresolvedVars ? " rp-url-preview__value--warn" : ""}`}>
            {resolvedPreviewUrl}
          </code>
          {hasUnresolvedVars && (
            <span className="rp-url-preview__hint">
              {activeEnvId
                ? "Some variables are not in the active environment."
                : "Select an environment to resolve variables."}
            </span>
          )}
        </div>
      )}

      {/* ── Deprecation warning ── */}
      {loadedReq?.isDeprecated && (
        <div className="rp-deprecation" role="alert">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          Deprecated{loadedReq.deprecationMessage ? ` — ${loadedReq.deprecationMessage}` : ""}
        </div>
      )}

      {/* ── Collection breadcrumb ── */}
      <div className="rp-breadcrumb">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
        {collectionName}
      </div>

      {/* ── Execution error ── */}
      {execError && (
        <div className="rp-exec-error" role="alert">Execution failed: {execError}</div>
      )}

      {/* ── Request config tabs ── */}
      <div className="rp-request-section">
        <div role="tablist" className="rp-req-tabs" aria-label="Request configuration">
          {(["params", "headers", "body", "auth"] as ReqTab[]).map(tab => {
            let badge: string | null = null;
            if (tab === "params") { const n = queryParams.filter(p => p.enabled && p.key).length; if (n) badge = String(n); }
            if (tab === "headers") { const n = reqHeaders.filter(p => p.enabled && p.key).length; if (n) badge = String(n); }
            if (tab === "body" && bodyType !== "none") badge = "•";
            if (tab === "auth" && authType !== "none") badge = "•";
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeReqTab === tab}
                className={`rp-req-tab${activeReqTab === tab ? " rp-req-tab--active" : ""}`}
                onClick={() => setActiveReqTab(tab)}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {badge && <span className="rp-tab-badge">{badge}</span>}
              </button>
            );
          })}
        </div>

        <div className="rp-req-panel">
          {activeReqTab === "params" && (
            <KVEditor pairs={queryParams} onChange={p => { setQueryParams(p); markDirty(); }} />
          )}
          {activeReqTab === "headers" && (
            <KVEditor pairs={reqHeaders} onChange={p => { setReqHeaders(p); markDirty(); }} />
          )}
          {activeReqTab === "body" && (
            <div className="rp-body-editor">
              <div className="rp-body-type-bar">
                {BODY_TYPES.map(bt => (
                  <button key={bt.value} type="button"
                    className={`rp-body-type-btn${bodyType === bt.value ? " rp-body-type-btn--active" : ""}`}
                    onClick={() => { setBodyType(bt.value); markDirty(); }}>
                    {bt.label}
                  </button>
                ))}
              </div>
              {bodyType === "none" && <div className="rp-body-none">This request has no body.</div>}
              {(bodyType === "json" || bodyType === "raw") && (
                <textarea className="rp-body-textarea" value={bodyContent}
                  onChange={e => { setBodyContent(e.target.value); markDirty(); }}
                  placeholder={bodyType === "json" ? '{\n  "key": "value"\n}' : "Raw request body"}
                  spellCheck={false} />
              )}
              {(bodyType === "form-data" || bodyType === "x-www-form-urlencoded") && (
                <KVEditor pairs={formDataPairs} onChange={p => { setFormDataPairs(p); markDirty(); }} />
              )}
            </div>
          )}
          {activeReqTab === "auth" && (
            <div className="rp-auth-editor">
              <div className="rp-auth-type-row">
                <label className="rp-auth-label">Type</label>
                <select className="rp-auth-select" value={authType}
                  onChange={e => { setAuthType(e.target.value as AuthType); markDirty(); }}>
                  <option value="none">No Auth</option>
                  <option value="bearer">Bearer Token</option>
                  <option value="basic">Basic Auth</option>
                  <option value="api-key">API Key</option>
                </select>
              </div>
              {authType === "bearer" && (
                <div className="rp-auth-field">
                  <label className="rp-auth-label">Token</label>
                  <input className="rp-auth-input" type="text" placeholder="eyJhbGci…" value={authToken}
                    onChange={e => { setAuthToken(e.target.value); markDirty(); }} spellCheck={false} />
                </div>
              )}
              {authType === "basic" && (
                <>
                  <div className="rp-auth-field">
                    <label className="rp-auth-label">Username</label>
                    <input className="rp-auth-input" type="text" value={authUser}
                      onChange={e => { setAuthUser(e.target.value); markDirty(); }} />
                  </div>
                  <div className="rp-auth-field">
                    <label className="rp-auth-label">Password</label>
                    <div className="rp-auth-pass-row">
                      <input className="rp-auth-input" type={showAuthPass ? "text" : "password"} value={authPass}
                        onChange={e => { setAuthPass(e.target.value); markDirty(); }} />
                      <button type="button" className="rp-auth-eye" onClick={() => setShowAuthPass(v => !v)}
                        aria-label={showAuthPass ? "Hide password" : "Show password"}>
                        {showAuthPass ? "Hide" : "Show"}
                      </button>
                    </div>
                  </div>
                </>
              )}
              {authType === "api-key" && (
                <>
                  <div className="rp-auth-field">
                    <label className="rp-auth-label">Key Name</label>
                    <input className="rp-auth-input" type="text" value={authKeyName}
                      onChange={e => { setAuthKeyName(e.target.value); markDirty(); }} />
                  </div>
                  <div className="rp-auth-field">
                    <label className="rp-auth-label">Value</label>
                    <input className="rp-auth-input" type="text" value={authKey}
                      onChange={e => { setAuthKey(e.target.value); markDirty(); }} />
                  </div>
                  <div className="rp-auth-field">
                    <label className="rp-auth-label">Add to</label>
                    <select className="rp-auth-select" value={authKeyIn}
                      onChange={e => { setAuthKeyIn(e.target.value as "header" | "query"); markDirty(); }}>
                      <option value="header">Header</option>
                      <option value="query">Query Param</option>
                    </select>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Empty / executing state ── */}
      {!response && !executing && (
        <div className="rp-empty">
          <div className="rp-empty__icon" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <p>Click <strong>Send</strong> to execute this request.</p>
          <span>Environment variables are resolved automatically on the server.</span>
        </div>
      )}
      {executing && !response && (
        <div className="rp-empty rp-empty--loading">
          <div className="rp-spinner-lg" aria-label="Executing…" />
          <p>Executing…</p>
        </div>
      )}

      {/* ── Response ── */}
      {response && (
        <div className="rp-response">
          <div className="rp-response__status-bar" aria-live="polite" aria-atomic="true">
            <span className={`rp-status ${statusClass}`}>
              {response.statusCode ?? (response.isSuccessful ? "OK" : "Error")}{" "}
              {response.reasonPhrase ?? ""}
            </span>
            <span className="rp-response__meta-item">{response.durationMs} ms</span>
            {response.responseSizeBytes != null && (
              <span className="rp-response__meta-item">{formatBytes(response.responseSizeBytes)}</span>
            )}
            {executing && <span className="rp-spinner-sm" aria-label="Refreshing…" />}
          </div>

          {response.errorMessage && (
            <div className="rp-response__error-msg" role="alert">{response.errorMessage}</div>
          )}
          {response.responseBodyTruncated && (
            <div className="rp-response__warn">Response truncated by server (limit: 5 MiB). Full body in history.</div>
          )}
          {!response.responseBodyTruncated && truncated && (
            <div className="rp-response__warn">Display limited to {formatBytes(PREVIEW_LIMIT)}. Preserved in history.</div>
          )}

          <div role="tablist" className="rp-tabs" aria-label="Response sections">
            {(["body", "headers", "cookies", "details"] as ResTab[]).map(tab => (
              <button key={tab} type="button" role="tab" aria-selected={activeResTab === tab}
                className={`rp-tab${activeResTab === tab ? " rp-tab--active" : ""}`}
                onClick={() => setActiveResTab(tab)}>
                {tab === "headers" ? `Headers (${headerCount})`
                  : tab === "cookies" ? `Cookies${cookies.length ? ` (${cookies.length})` : ""}`
                  : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>

          <div className="rp-tab-content">
            {activeResTab === "body" && (
              <div className="rp-body-panel" role="tabpanel">
                <div className="rp-body-toolbar">
                  <div className="rp-view-toggle">
                    <button type="button" className={`rp-view-btn${viewMode === "pretty" ? " rp-view-btn--active" : ""}`} onClick={() => setViewMode("pretty")}>Pretty</button>
                    <button type="button" className={`rp-view-btn${viewMode === "raw" ? " rp-view-btn--active" : ""}`} onClick={() => setViewMode("raw")}>Raw</button>
                  </div>
                  <span className="rp-body-toolbar__type">{isJson ? "JSON" : (response.contentType ?? "Text")}</span>
                  <button type="button" className="rp-copy-btn" onClick={handleCopy}>
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>
                {displayBody ? (
                  <pre className="rp-body-pre">
                    {viewMode === "pretty" && isJson
                      ? <JsonHighlight text={prettyBody} />
                      : (viewMode === "pretty" ? prettyBody : displayBody)}
                  </pre>
                ) : (
                  <div className="rp-body-empty">No response body.</div>
                )}
              </div>
            )}

            {activeResTab === "headers" && (
              <div className="rp-headers-panel" role="tabpanel">
                {headerCount === 0 ? (
                  <div className="rp-headers-empty">No response headers.</div>
                ) : (
                  <table className="rp-headers-table">
                    <thead><tr><th>Header</th><th>Value</th></tr></thead>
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

            {activeResTab === "cookies" && (
              <div className="rp-cookies-panel" role="tabpanel">
                {cookies.length === 0 ? (
                  <div className="rp-headers-empty">No cookies in this response.</div>
                ) : (
                  <table className="rp-headers-table">
                    <thead><tr><th>Name</th><th>Value</th><th>Attributes</th></tr></thead>
                    <tbody>
                      {cookies.map((c, i) => (
                        <tr key={i}>
                          <td className="rp-headers-table__name">{c.name}</td>
                          <td style={{ maxWidth: 220, wordBreak: "break-all" }}>{c.value}</td>
                          <td style={{ color: "var(--text-muted, #94a3b8)", fontSize: "11px" }}>{c.attrs}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {activeResTab === "details" && (
              <div className="rp-details-panel" role="tabpanel">
                <dl className="rp-details">
                  <dt>Method</dt><dd>{response.method}</dd>
                  <dt>URL</dt><dd className="rp-details__url">{response.url}</dd>
                  <dt>Status</dt>
                  <dd>{response.statusCode != null ? `${response.statusCode} ${response.reasonPhrase ?? ""}`.trim() : "No status"}</dd>
                  <dt>Content Type</dt><dd>{response.contentType ?? "Unknown"}</dd>
                  <dt>Size</dt><dd>{response.responseSizeBytes != null ? formatBytes(response.responseSizeBytes) : "Unknown"}</dd>
                  <dt>Duration</dt><dd>{response.durationMs} ms</dd>
                  <dt>Started</dt><dd>{new Date(response.startedAt).toLocaleString()}</dd>
                  <dt>Completed</dt><dd>{new Date(response.completedAt).toLocaleString()}</dd>
                  {response.environmentAudit && (
                    <>
                      <dt>Env Vars</dt>
                      <dd>{response.environmentAudit.resolvedVariableCount} resolved
                        {response.environmentAudit.resolvedVariableKeys.length > 0 &&
                          ` (${response.environmentAudit.resolvedVariableKeys.join(", ")})`}
                      </dd>
                    </>
                  )}
                  <dt>Execution ID</dt><dd className="rp-details__id">{response.executionId}</dd>
                </dl>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Auth helpers ───────────────────────────────────────────────────────────

function detectAuth(headers: Record<string, string>) {
  const auth = headers["Authorization"] ?? headers["authorization"] ?? "";
  const rest = Object.fromEntries(
    Object.entries(headers).filter(([k]) => k.toLowerCase() !== "authorization")
  );
  if (auth.startsWith("Bearer ")) {
    return { type: "bearer" as AuthType, token: auth.slice(7), user: "", pass: "", keyName: "", key: "", keyIn: "header" as const, rest };
  }
  if (auth.startsWith("Basic ")) {
    try {
      const decoded = atob(auth.slice(6));
      const colon = decoded.indexOf(":");
      return { type: "basic" as AuthType, token: "", user: colon >= 0 ? decoded.slice(0, colon) : decoded, pass: colon >= 0 ? decoded.slice(colon + 1) : "", keyName: "", key: "", keyIn: "header" as const, rest };
    } catch { /* fall through */ }
  }
  return { type: "none" as AuthType, token: "", user: "", pass: "", keyName: "", key: "", keyIn: "header" as const, rest };
}

function buildAuthHeaders(
  authType: AuthType,
  token: string, user: string, pass: string,
  keyName: string, key: string, keyIn: "header" | "query",
): Record<string, string> {
  if (authType === "bearer" && token) return { Authorization: `Bearer ${token}` };
  if (authType === "basic" && user) return { Authorization: `Basic ${btoa(`${user}:${pass}`)}` };
  if (authType === "api-key" && keyName && key && keyIn === "header") return { [keyName]: key };
  return {};
}
