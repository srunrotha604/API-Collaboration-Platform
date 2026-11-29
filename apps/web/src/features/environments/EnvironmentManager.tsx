"use client";

import "./EnvironmentManager.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { EnvironmentResponse, EnvironmentVariableResponse } from "@apihub/api-client";
import { environmentService, environmentVariableService } from "@/lib/api";
import { ConfirmDialog } from "@apihub/ui";

// ── Postman environment utilities (browser) ───────────────────────────────

interface PostmanEnvValue { key: string; value: string; enabled: boolean; type: "default" | "secret"; }
interface PostmanEnvironment { name: string; values: PostmanEnvValue[]; _postman_variable_scope: "environment"; }

function isPostmanEnvironment(json: unknown): json is PostmanEnvironment {
  const e = json as PostmanEnvironment;
  return e?._postman_variable_scope === "environment" && Array.isArray(e?.values);
}

function readJsonFile(file: File): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try { resolve(JSON.parse(e.target?.result as string)); }
      catch { reject(new Error("Invalid JSON file")); }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}

function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Variable row state ────────────────────────────────────────────────────

interface VariableRow {
  id?: string;
  key: string;
  value: string;
  isSecret: boolean;
  isNew?: boolean;
  isDirty?: boolean;
}

function toRows(vars: EnvironmentVariableResponse[]): VariableRow[] {
  return vars.map((v) => ({
    id: v.id,
    key: v.key,
    // Secret values are never returned by the backend; use empty string as placeholder
    value: v.isSecret ? "" : (v.value ?? ""),
    isSecret: v.isSecret,
  }));
}

// ── Main component ────────────────────────────────────────────────────────

export function EnvironmentManager({ workspaceId }: { workspaceId: string }) {
  const [environments, setEnvironments] = useState<EnvironmentResponse[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [envLoading, setEnvLoading] = useState(true);
  const [envError, setEnvError] = useState<string | null>(null);

  const [variables, setVariables] = useState<VariableRow[]>([]);
  const [varLoading, setVarLoading] = useState(false);
  const [varError, setVarError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [creating, setCreating] = useState(false);

  const [editingEnvId, setEditingEnvId] = useState<string | null>(null);
  const [editingEnvName, setEditingEnvName] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<EnvironmentResponse | null>(null);

  const [descEditing, setDescEditing] = useState(false);
  const [descEditVal, setDescEditVal] = useState("");

  const [searchQuery, setSearchQuery] = useState("");

  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const createInputRef = useRef<HTMLInputElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  // ── Load environments ──────────────────────────────────────────────────

  const loadEnvironments = useCallback(async () => {
    setEnvLoading(true);
    setEnvError(null);
    try {
      const result = await environmentService.list(workspaceId);
      setEnvironments(result.environments);
      const aid = result.activeEnvironmentId ?? null;
      setActiveId(aid);
      // Default selection: active env, then first env
      setSelectedId((prev) => prev ?? aid ?? result.environments[0]?.id ?? null);
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to load environments.");
    } finally {
      setEnvLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => { void loadEnvironments(); }, [loadEnvironments]);

  useEffect(() => {
    if (showCreate) setTimeout(() => createInputRef.current?.focus(), 40);
  }, [showCreate]);

  // ── Load variables for selected env ───────────────────────────────────

  const loadVariables = useCallback(async (envId: string) => {
    setVarLoading(true);
    setVarError(null);
    try {
      const vars = await environmentVariableService.list(workspaceId, envId);
      setVariables(toRows(vars));
    } catch (err) {
      setVarError(err instanceof Error ? err.message : "Failed to load variables.");
    } finally {
      setVarLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (selectedId) void loadVariables(selectedId);
    else setVariables([]);
    setSearchQuery("");
    setDescEditing(false);
  }, [selectedId, loadVariables]);

  // ── Environment CRUD ───────────────────────────────────────────────────

  async function handleCreateEnvironment(e: React.FormEvent) {
    e.preventDefault();
    const name = createName.trim();
    if (!name) return;
    setCreating(true);
    setEnvError(null);
    try {
      const env = await environmentService.create(workspaceId, { name });
      setEnvironments((prev) => [...prev, env]);
      setSelectedId(env.id);
      setCreateName("");
      setShowCreate(false);
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to create environment.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRenameEnv(envId: string) {
    const trimmed = editingEnvName.trim();
    setEditingEnvId(null);
    if (!trimmed) return;
    const existing = environments.find((e) => e.id === envId);
    if (!existing || trimmed === existing.name) return;
    setEnvError(null);
    try {
      const updated = await environmentService.update(workspaceId, envId, {
        name: trimmed,
        description: existing.description,
      });
      setEnvironments((prev) => prev.map((e) => (e.id === envId ? updated : e)));
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to rename environment.");
    }
  }

  async function handleDeleteEnvironment() {
    if (!deleteTarget) return;
    setEnvError(null);
    try {
      await environmentService.delete(workspaceId, deleteTarget.id);
      setEnvironments((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      if (selectedId === deleteTarget.id) {
        const remaining = environments.filter((e) => e.id !== deleteTarget.id);
        setSelectedId(remaining[0]?.id ?? null);
      }
      if (activeId === deleteTarget.id) setActiveId(null);
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to delete environment.");
    } finally {
      setDeleteTarget(null);
    }
  }

  async function handleDuplicate(env: EnvironmentResponse) {
    setEnvError(null);
    try {
      const dup = await environmentService.duplicate(workspaceId, env.id, {
        name: `${env.name} (copy)`,
      });
      setEnvironments((prev) => [...prev, dup]);
      setSelectedId(dup.id);
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to duplicate environment.");
    }
  }

  async function handleSetActive(envId: string) {
    setEnvError(null);
    try {
      if (activeId === envId) {
        await environmentService.clearActive(workspaceId);
        setActiveId(null);
      } else {
        await environmentService.setActive(workspaceId, { environmentId: envId });
        setActiveId(envId);
      }
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to update active environment.");
    }
  }

  // ── Description editing ────────────────────────────────────────────────

  async function handleSaveDescription() {
    setDescEditing(false);
    if (!selectedId) return;
    const existing = environments.find((e) => e.id === selectedId);
    if (!existing) return;
    const trimmed = descEditVal.trim();
    if (trimmed === (existing.description ?? "")) return;
    setEnvError(null);
    try {
      const updated = await environmentService.update(workspaceId, selectedId, {
        name: existing.name,
        description: trimmed || null,
      });
      setEnvironments((prev) => prev.map((e) => (e.id === selectedId ? updated : e)));
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to save description.");
    }
  }

  // ── Postman export ─────────────────────────────────────────────────────

  async function handleExportEnv(env: EnvironmentResponse) {
    setEnvError(null);
    try {
      const data = await environmentService.exportEnv(workspaceId, env.id, false);
      const postman: PostmanEnvironment = {
        name: data.name,
        _postman_variable_scope: "environment",
        values: data.variables.map((v) => ({
          key: v.key,
          value: v.value ?? "",
          enabled: true,
          type: v.isSecret ? "secret" : "default",
        })),
      };
      const filename = `${env.name.replace(/[^a-z0-9_-]/gi, "_")}.postman_environment.json`;
      downloadJson(postman, filename);
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Export failed.");
    }
  }

  // ── Postman import ─────────────────────────────────────────────────────

  async function handleImportEnv(file: File) {
    setImporting(true);
    setImportError(null);
    try {
      const json = await readJsonFile(file);
      let name: string;
      let variables: Array<{ key: string; value?: string | null; isSecret: boolean }>;

      if (isPostmanEnvironment(json)) {
        name = (json as PostmanEnvironment).name;
        variables = (json as PostmanEnvironment).values.map((v) => ({
          key: v.key,
          value: v.value,
          isSecret: v.type === "secret",
        }));
      } else {
        const native = json as { name?: string; variables?: typeof variables };
        if (!native?.name || !Array.isArray(native.variables)) {
          throw new Error("Unrecognised format. Use a Postman Environment JSON.");
        }
        name = native.name;
        variables = native.variables;
      }

      const result = await environmentService.importEnv(workspaceId, { name, variables });
      await loadEnvironments();
      setSelectedId(result.environmentId);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImporting(false);
      if (importFileRef.current) importFileRef.current.value = "";
    }
  }

  // ── Variable management ────────────────────────────────────────────────

  function addRow() {
    setVariables((prev) => [
      ...prev,
      { key: "", value: "", isSecret: false, isNew: true, isDirty: true },
    ]);
  }

  function updateRow(index: number, patch: Partial<VariableRow>) {
    setVariables((prev) =>
      prev.map((r, i) => (i === index ? { ...r, ...patch, isDirty: true } : r))
    );
  }

  function removeRow(index: number) {
    setVariables((prev) => prev.filter((_, i) => i !== index));
  }

  async function saveVariables() {
    if (!selectedId) return;
    setSaving(true);
    setVarError(null);
    try {
      const validRows = variables.filter((r) => r.key.trim());
      await environmentVariableService.bulkUpdate(workspaceId, selectedId, {
        variables: validRows.map((r) => ({
          key: r.key.trim(),
          value: r.value,
          isSecret: r.isSecret,
        })),
      });

      // Delete rows where user cleared the key (marked for deletion)
      const toDelete = variables.filter((r) => r.id && !r.key.trim());
      if (toDelete.length > 0) {
        await environmentVariableService.bulkDelete(workspaceId, selectedId, {
          variableIds: toDelete.map((r) => r.id!),
        });
      }

      await loadVariables(selectedId);
    } catch (err) {
      setVarError(err instanceof Error ? err.message : "Failed to save variables.");
    } finally {
      setSaving(false);
    }
  }

  // ── Derived ────────────────────────────────────────────────────────────

  const selectedEnv = environments.find((e) => e.id === selectedId);
  const hasDirty = variables.some((r) => r.isDirty);
  const filteredVariables = searchQuery.trim()
    ? variables.filter((r) => r.key.toLowerCase().includes(searchQuery.toLowerCase()))
    : variables;

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="ev-root">
      {/* ── Sidebar ── */}
      <div className="ev-sidebar">
        <div className="ev-sidebar__header">
          <span className="ev-sidebar__title">Environments</span>
          <div className="ev-sidebar__header-actions">
            <input
              ref={importFileRef}
              type="file"
              accept=".json"
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportEnv(file);
              }}
            />
            <button
              type="button"
              className="ev-icon-btn"
              title="Import Postman environment (.json)"
              disabled={importing}
              onClick={() => importFileRef.current?.click()}
            >
              <UploadIcon />
            </button>
            <button
              type="button"
              className="ev-sidebar__new-btn"
              onClick={() => { setShowCreate((v) => !v); setCreateName(""); }}
            >
              <PlusIcon /> New
            </button>
          </div>
        </div>

        {importError && <div className="ev-import-error">{importError}</div>}
        {importing && <div className="ev-loading"><div className="ev-spinner" /> Importing…</div>}

        {showCreate && (
          <form className="ev-create-form" onSubmit={(e) => void handleCreateEnvironment(e)}>
            <input
              ref={createInputRef}
              className="ev-create-input"
              placeholder="Environment name"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Escape") setShowCreate(false); }}
              maxLength={100}
              disabled={creating}
            />
            <div className="ev-create-actions">
              <button
                type="submit"
                className="ev-btn ev-btn--primary"
                disabled={creating || !createName.trim()}
              >
                {creating ? "Creating…" : "Create"}
              </button>
              <button
                type="button"
                className="ev-btn"
                onClick={() => setShowCreate(false)}
                disabled={creating}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {envError && <div className="ev-error">{envError}</div>}

        {envLoading ? (
          <div className="ev-loading"><div className="ev-spinner" /> Loading…</div>
        ) : environments.length === 0 ? (
          <p className="ev-empty-sidebar">No environments yet. Create one to get started.</p>
        ) : (
          <ul className="ev-env-list">
            {environments.map((env) => (
              <li
                key={env.id}
                className={`ev-env-item${selectedId === env.id ? " ev-env-item--selected" : ""}`}
              >
                {editingEnvId === env.id ? (
                  <input
                    className="ev-env-inline-input"
                    value={editingEnvName}
                    autoFocus
                    onChange={(e) => setEditingEnvName(e.target.value)}
                    onBlur={() => void handleRenameEnv(env.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void handleRenameEnv(env.id);
                      if (e.key === "Escape") setEditingEnvId(null);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="ev-env-name-btn"
                    onClick={() => setSelectedId(env.id)}
                    onDoubleClick={() => {
                      setEditingEnvId(env.id);
                      setEditingEnvName(env.name);
                    }}
                    title="Click to select · Double-click to rename"
                  >
                    {activeId === env.id && <span className="ev-active-dot" title="Active" />}
                    <span className="ev-env-name-text">{env.name}</span>
                  </button>
                )}

                {editingEnvId !== env.id && (
                  <div className="ev-env-actions">
                    <button
                      type="button"
                      className={`ev-icon-btn${activeId === env.id ? " ev-icon-btn--active" : ""}`}
                      title={activeId === env.id ? "Deactivate" : "Set as active"}
                      onClick={() => void handleSetActive(env.id)}
                    >
                      <CheckIcon />
                    </button>
                    <button
                      type="button"
                      className="ev-icon-btn"
                      title="Rename"
                      onClick={() => { setEditingEnvId(env.id); setEditingEnvName(env.name); }}
                    >
                      <PencilIcon />
                    </button>
                    <button
                      type="button"
                      className="ev-icon-btn"
                      title="Duplicate"
                      onClick={() => void handleDuplicate(env)}
                    >
                      <CopyIcon />
                    </button>
                    <button
                      type="button"
                      className="ev-icon-btn"
                      title="Export as Postman environment"
                      onClick={() => void handleExportEnv(env)}
                    >
                      <DownloadIcon />
                    </button>
                    <button
                      type="button"
                      className="ev-icon-btn ev-icon-btn--danger"
                      title="Delete"
                      onClick={() => setDeleteTarget(env)}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* ── Main panel ── */}
      <div className="ev-main">
        {!selectedEnv ? (
          <div className="ev-main__placeholder">
            <div className="ev-main__placeholder-icon">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
              </svg>
            </div>
            <p>{environments.length === 0 ? "Create an environment to manage variables." : "Select an environment to manage its variables."}</p>
          </div>
        ) : (
          <>
            <div className="ev-main__header">
              <div>
                <h2 className="ev-main__title">{selectedEnv.name}</h2>
                {activeId === selectedId && (
                  <div className="ev-active-badge">
                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", display: "inline-block" }} />
                    Active environment
                  </div>
                )}
                {descEditing ? (
                  <textarea
                    className="ev-desc-input"
                    value={descEditVal}
                    rows={2}
                    autoFocus
                    placeholder="Add a description…"
                    onChange={(e) => setDescEditVal(e.target.value)}
                    onBlur={() => void handleSaveDescription()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void handleSaveDescription(); }
                      if (e.key === "Escape") setDescEditing(false);
                    }}
                  />
                ) : (
                  <button
                    type="button"
                    className="ev-desc-btn"
                    onClick={() => { setDescEditVal(selectedEnv.description ?? ""); setDescEditing(true); }}
                  >
                    {selectedEnv.description
                      ? <span>{selectedEnv.description}</span>
                      : <span className="ev-desc-placeholder">Add a description…</span>
                    }
                    <span className="ev-desc-edit-icon"><PencilIcon /></span>
                  </button>
                )}
              </div>
              <div className="ev-main__actions">
                <button type="button" className="ev-btn" onClick={addRow}>
                  + Add variable
                </button>
                <button
                  type="button"
                  className="ev-btn ev-btn--primary"
                  disabled={saving || !hasDirty}
                  onClick={() => void saveVariables()}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>

            {varError && <div className="ev-var-error" role="alert">{varError}</div>}

            <div className="ev-search-bar">
              <SearchIcon />
              <input
                className="ev-search-input"
                type="text"
                placeholder="Search variables…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ev-icon-btn"
                  title="Clear search"
                  onClick={() => setSearchQuery("")}
                >
                  <XIcon />
                </button>
              )}
            </div>

            <div className="ev-var-scroll">
              {varLoading ? (
                <div className="ev-loading"><div className="ev-spinner" /> Loading variables…</div>
              ) : (
                <table className="ev-var-table">
                  <thead>
                    <tr>
                      <th>Key</th>
                      <th>Value</th>
                      <th>Secret</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {variables.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="ev-var-empty">
                          No variables. Click &ldquo;+ Add variable&rdquo; to get started.
                        </td>
                      </tr>
                    ) : filteredVariables.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="ev-var-empty">
                          No variables match &ldquo;{searchQuery}&rdquo;.
                        </td>
                      </tr>
                    ) : (
                      filteredVariables.map((row) => {
                        const i = variables.indexOf(row);
                        return (
                          <VariableRowUI
                            key={row.id ?? `new-${i}`}
                            row={row}
                            onChange={(patch) => updateRow(i, patch)}
                            onRemove={() => removeRow(i)}
                          />
                        );
                      })
                    )}
                  </tbody>
                </table>
              )}
            </div>

            {hasDirty && (
              <div className="ev-unsaved-banner">
                Unsaved changes — click &ldquo;Save changes&rdquo; to apply.
              </div>
            )}
          </>
        )}
      </div>

      {/* Delete confirmation */}
      {deleteTarget && (
        <ConfirmDialog
          title="Delete environment"
          description={`Delete "${deleteTarget.name}" and all its variables? This cannot be undone.`}
          confirmLabel="Delete"
          destructive
          onConfirm={() => void handleDeleteEnvironment()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

// ── Variable row ──────────────────────────────────────────────────────────

function VariableRowUI({
  row,
  onChange,
  onRemove,
}: {
  row: VariableRow;
  onChange: (patch: Partial<VariableRow>) => void;
  onRemove: () => void;
}) {
  const [revealed, setRevealed] = useState(false);

  return (
    <tr className={row.isDirty ? "ev-var-row--dirty" : ""}>
      <td>
        <input
          className="ev-var-input ev-var-input--key"
          value={row.key}
          placeholder="VARIABLE_NAME"
          onChange={(e) => onChange({ key: e.target.value })}
          spellCheck={false}
        />
      </td>
      <td>
        <div className="ev-var-value-cell">
          <input
            className="ev-var-input"
            type={row.isSecret && !revealed ? "password" : "text"}
            value={row.value}
            placeholder={row.isSecret && !row.isNew ? "Encrypted — type to replace" : "value"}
            onChange={(e) => onChange({ value: e.target.value })}
            spellCheck={false}
            autoComplete="off"
          />
          {row.isSecret && (
            <button
              type="button"
              className="ev-icon-btn"
              title={revealed ? "Hide value" : "Reveal value"}
              onClick={() => setRevealed((v) => !v)}
            >
              {revealed ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          )}
        </div>
      </td>
      <td>
        <label className="ev-secret-toggle" title="Mark as secret (encrypted at rest)">
          <input
            type="checkbox"
            checked={row.isSecret}
            onChange={(e) => onChange({ isSecret: e.target.checked })}
          />
          <span className={row.isSecret ? "ev-secret-label--on" : ""}>
            {row.isSecret ? "Secret" : "Plain"}
          </span>
        </label>
      </td>
      <td>
        <button
          type="button"
          className="ev-icon-btn ev-icon-btn--danger"
          title="Remove variable"
          onClick={onRemove}
        >
          <TrashIcon />
        </button>
      </td>
    </tr>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────

function PlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
      <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/>
      <line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}
