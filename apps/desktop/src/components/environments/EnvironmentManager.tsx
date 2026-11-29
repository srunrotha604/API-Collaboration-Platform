import "./EnvironmentManager.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { environmentService, environmentVariableService } from "../../lib/api";
import type { EnvironmentResponse } from "@apihub/api-client";
import {
  backendExportToPostmanEnv,
  postmanEnvToBackendImport,
  isPostmanEnvironment,
  downloadJson,
  readJsonFile,
} from "../../lib/postman";

interface Props {
  workspaceId: string;
  focusEnvId?: string;
}

type VariableRow = {
  id?: string;
  key: string;
  value: string;
  isSecret: boolean;
  isNew?: boolean;
  isDirty?: boolean;
  revealed?: boolean;
};

export function EnvironmentManager({ workspaceId, focusEnvId }: Props) {
  const [environments, setEnvironments] = useState<EnvironmentResponse[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [envLoading, setEnvLoading] = useState(false);
  const [envError, setEnvError] = useState<string | null>(null);

  const [variables, setVariables] = useState<VariableRow[]>([]);
  const [varLoading, setVarLoading] = useState(false);
  const [varError, setVarError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [createName, setCreateName] = useState("");
  const [creating, setCreating] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  const [editingEnvId, setEditingEnvId] = useState<string | null>(null);
  const [editingEnvName, setEditingEnvName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const createInputRef = useRef<HTMLInputElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const loadEnvironments = useCallback(async () => {
    setEnvLoading(true);
    setEnvError(null);
    try {
      const result = await environmentService.list(workspaceId);
      setEnvironments(result.environments);
      setActiveId(result.activeEnvironmentId ?? null);
      if (!selectedId) {
        setSelectedId(result.activeEnvironmentId ?? result.environments[0]?.id ?? null);
      }
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to load environments.");
    } finally {
      setEnvLoading(false);
    }
  }, [workspaceId, selectedId]);

  useEffect(() => {
    void loadEnvironments();
  }, [workspaceId]);

  useEffect(() => {
    if (focusEnvId) setSelectedId(focusEnvId);
  }, [focusEnvId]);

  const loadVariables = useCallback(async (envId: string) => {
    setVarLoading(true);
    setVarError(null);
    try {
      const vars = await environmentVariableService.list(workspaceId, envId);
      setVariables(
        vars.map((v) => ({
          id: v.id,
          key: v.key,
          value: v.isSecret ? "" : (v.value ?? ""),
          isSecret: v.isSecret,
          revealed: false,
        }))
      );
    } catch (err) {
      setVarError(err instanceof Error ? err.message : "Failed to load variables.");
    } finally {
      setVarLoading(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (selectedId) {
      void loadVariables(selectedId);
    }
  }, [selectedId, loadVariables]);

  useEffect(() => {
    if (showCreate) {
      setTimeout(() => createInputRef.current?.focus(), 50);
    }
  }, [showCreate]);

  async function handleCreateEnvironment(e: React.FormEvent) {
    e.preventDefault();
    if (!createName.trim()) return;
    setCreating(true);
    try {
      const env = await environmentService.create(workspaceId, { name: createName.trim() });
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

  async function handleDeleteEnvironment(envId: string) {
    setConfirmDeleteId(null);
    try {
      await environmentService.delete(workspaceId, envId);
      setEnvironments((prev) => prev.filter((e) => e.id !== envId));
      if (selectedId === envId) {
        const remaining = environments.filter((e) => e.id !== envId);
        setSelectedId(remaining[0]?.id ?? null);
      }
      if (activeId === envId) setActiveId(null);
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to delete environment.");
    }
  }

  async function handleDuplicateEnvironment(env: EnvironmentResponse) {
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
    try {
      if (activeId === envId) {
        await environmentService.clearActive(workspaceId);
        setActiveId(null);
      } else {
        await environmentService.setActive(workspaceId, { environmentId: envId });
        setActiveId(envId);
      }
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to set active environment.");
    }
  }

  async function handleRenameEnv(envId: string) {
    const trimmed = editingEnvName.trim();
    if (!trimmed) { setEditingEnvId(null); return; }
    try {
      const updated = await environmentService.update(workspaceId, envId, {
        name: trimmed,
        description: environments.find((e) => e.id === envId)?.description,
      });
      setEnvironments((prev) => prev.map((e) => (e.id === envId ? updated : e)));
    } catch (err) {
      setEnvError(err instanceof Error ? err.message : "Failed to rename environment.");
    } finally {
      setEditingEnvId(null);
    }
  }

  function addVariableRow() {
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

  async function handleExportEnv(env: EnvironmentResponse) {
    try {
      const data = await environmentService.exportEnv(workspaceId, env.id, false);
      const postman = backendExportToPostmanEnv(data);
      const filename = `${env.name.replace(/[^a-z0-9_-]/gi, "_")}.postman_environment.json`;
      await downloadJson(postman, filename);
    } catch (err) {
      setVarError(err instanceof Error ? err.message : "Export failed.");
    }
  }

  async function handleImportEnv(file: File) {
    setImporting(true);
    setImportError(null);
    try {
      const json = await readJsonFile(file);
      let name: string;
      let variables: Array<{ key: string; value?: string | null; isSecret: boolean }>;

      if (isPostmanEnvironment(json)) {
        const backend = postmanEnvToBackendImport(json);
        name = backend.name;
        variables = backend.variables;
      } else {
        // Try native format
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

      const deleted = variables.filter((r) => r.id && !r.key.trim());
      if (deleted.length > 0) {
        await environmentVariableService.bulkDelete(workspaceId, selectedId, {
          variableIds: deleted.map((r) => r.id!),
        });
      }

      await loadVariables(selectedId);
    } catch (err) {
      setVarError(err instanceof Error ? err.message : "Failed to save variables.");
    } finally {
      setSaving(false);
    }
  }

  const selectedEnv = environments.find((e) => e.id === selectedId);
  const hasDirty = variables.some((r) => r.isDirty);

  return (
    <div className="em">
      <div className="em__sidebar">
        <div className="em__sidebar-header">
          <span className="em__sidebar-title">Environments</span>
          <div className="em__sidebar-header-actions">
            <input
              ref={importFileRef}
              type="file"
              accept=".json"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImportEnv(f);
              }}
            />
            <button
              type="button"
              className="em__icon-btn em__icon-btn--sm"
              title={importing ? "Importing…" : "Import environment (Postman JSON)"}
              disabled={importing}
              onClick={() => importFileRef.current?.click()}
            >
              <ImportIcon />
            </button>
            <button
              type="button"
              className="em__icon-btn"
              title="New environment"
              onClick={() => setShowCreate((v) => !v)}
            >
              <PlusIcon />
            </button>
          </div>
        </div>
        {importError && <p className="em__import-error">{importError}</p>}

        {showCreate && (
          <form className="em__create-form" onSubmit={handleCreateEnvironment}>
            <input
              ref={createInputRef}
              className="em__create-input"
              placeholder="Environment name"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
            />
            <div className="em__create-actions">
              <button
                type="submit"
                className="em__btn em__btn--primary"
                disabled={creating || !createName.trim()}
              >
                {creating ? "Creating…" : "Create"}
              </button>
              <button
                type="button"
                className="em__btn"
                onClick={() => { setShowCreate(false); setCreateName(""); }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {envError && <div className="em__error em__error--sidebar">{envError}</div>}

        {envLoading ? (
          <p className="em__loading">Loading…</p>
        ) : environments.length === 0 ? (
          <p className="em__empty-sidebar">No environments yet.</p>
        ) : (
          <ul className="em__env-list">
            {environments.map((env) => (
              <li
                key={env.id}
                className={`em__env-item ${selectedId === env.id ? "em__env-item--selected" : ""}`}
              >
                {editingEnvId === env.id ? (
                  <input
                    className="em__inline-input"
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
                    className="em__env-name"
                    onClick={() => setSelectedId(env.id)}
                    onDoubleClick={() => {
                      setEditingEnvId(env.id);
                      setEditingEnvName(env.name);
                    }}
                    title="Click to select · Double-click to rename"
                  >
                    {activeId === env.id && (
                      <span className="em__active-dot" title="Active environment" />
                    )}
                    {env.name}
                  </button>
                )}

                {confirmDeleteId === env.id ? (
                  <div className="em__env-confirm-delete">
                    <span className="em__env-confirm-label">Delete?</span>
                    <button
                      type="button"
                      className="em__env-confirm-yes"
                      onClick={() => void handleDeleteEnvironment(env.id)}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      className="em__env-confirm-no"
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <div className="em__env-actions">
                    <button
                      type="button"
                      className={`em__icon-btn em__icon-btn--sm ${activeId === env.id ? "em__icon-btn--active" : ""}`}
                      title={activeId === env.id ? "Deactivate" : "Set as active"}
                      onClick={() => void handleSetActive(env.id)}
                    >
                      <CheckIcon />
                    </button>
                    <button
                      type="button"
                      className="em__icon-btn em__icon-btn--sm"
                      title="Export (Postman JSON)"
                      onClick={() => void handleExportEnv(env)}
                    >
                      <ExportIcon />
                    </button>
                    <button
                      type="button"
                      className="em__icon-btn em__icon-btn--sm"
                      title="Duplicate"
                      onClick={() => void handleDuplicateEnvironment(env)}
                    >
                      <CopyIcon />
                    </button>
                    <button
                      type="button"
                      className="em__icon-btn em__icon-btn--sm em__icon-btn--danger"
                      title="Delete"
                      onClick={() => setConfirmDeleteId(env.id)}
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

      <div className="em__main">
        {!selectedEnv ? (
          <div className="em__placeholder">
            <EnvironmentPlaceholderIcon />
            <p>Select or create an environment to manage its variables.</p>
          </div>
        ) : (
          <>
            <div className="em__main-header">
              <div>
                <h2 className="em__main-title">{selectedEnv.name}</h2>
                {activeId === selectedId && (
                  <span className="em__active-badge">Active environment</span>
                )}
              </div>
              <div className="em__main-actions">
                <button type="button" className="em__btn" onClick={addVariableRow}>
                  + Add variable
                </button>
                <button
                  type="button"
                  className="em__btn em__btn--primary"
                  disabled={saving || !hasDirty}
                  onClick={() => void saveVariables()}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>

            {varError && <div className="em__error">{varError}</div>}

            {varLoading ? (
              <p className="em__loading">Loading variables…</p>
            ) : (
              <div className="em__var-table-wrap">
                <table className="em__var-table">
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
                        <td colSpan={4} className="em__var-empty">
                          No variables. Click "Add variable" to get started.
                        </td>
                      </tr>
                    ) : (
                      variables.map((row, i) => (
                        <VariableRow
                          key={row.id ?? `new-${i}`}
                          row={row}
                          onChange={(patch) => updateRow(i, patch)}
                          onRemove={() => removeRow(i)}
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {hasDirty && (
              <div className="em__unsaved-banner">
                Unsaved changes — click "Save changes" to apply.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function VariableRow({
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
    <tr className={row.isDirty ? "em__var-row--dirty" : ""}>
      <td>
        <input
          className="em__var-input em__var-input--key"
          value={row.key}
          placeholder="VARIABLE_NAME"
          onChange={(e) => onChange({ key: e.target.value })}
        />
      </td>
      <td>
        <div className="em__var-value-cell">
          <input
            className="em__var-input"
            type={row.isSecret && !revealed ? "password" : "text"}
            value={row.value}
            placeholder={row.isSecret && !row.isNew ? "Encrypted — type to replace" : "value"}
            onChange={(e) => onChange({ value: e.target.value })}
          />
          {row.isSecret && (
            <button
              type="button"
              className="em__icon-btn em__icon-btn--sm"
              title={revealed ? "Hide value" : "Reveal value"}
              onClick={() => setRevealed((v) => !v)}
            >
              {revealed ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          )}
        </div>
      </td>
      <td>
        <label className="em__secret-toggle" title="Mark as secret (encrypted at rest)">
          <input
            type="checkbox"
            checked={row.isSecret}
            onChange={(e) => onChange({ isSecret: e.target.checked })}
          />
          <span className="em__secret-label">{row.isSecret ? "Secret" : "Plain"}</span>
        </label>
      </td>
      <td>
        <button
          type="button"
          className="em__icon-btn em__icon-btn--sm em__icon-btn--danger"
          title="Remove"
          onClick={onRemove}
        >
          <TrashIcon />
        </button>
      </td>
    </tr>
  );
}

// ── Icons ─────────────────────────────────────────────────────────────────────

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/>
      <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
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

function ExportIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  );
}

function ImportIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  );
}

function EnvironmentPlaceholderIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "#d1d5db" }}>
      <circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07M8.46 8.46a5 5 0 0 0 0 7.07"/>
    </svg>
  );
}
