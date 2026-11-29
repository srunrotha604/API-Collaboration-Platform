"use client";

import "./WorkspaceSettings.css";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/providers/WorkspaceProvider";
import { workspaceService } from "@/lib/api";
import { ConfirmDialog } from "@apihub/ui";

interface WorkspaceSettingsProps {
  onDeleted: () => void;
}

export function WorkspaceSettings({ onDeleted }: WorkspaceSettingsProps) {
  const { selectedWorkspace, currentRole, reloadWorkspaces } = useWorkspace();

  const [name, setName] = useState(selectedWorkspace?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Reset all form state whenever the selected workspace changes.
  useEffect(() => {
    setName(selectedWorkspace?.name ?? "");
    setSaving(false);
    setSaveError(null);
    setSaveSuccess(false);
    setShowDeleteConfirm(false);
    setDeleting(false);
    setDeleteError(null);
  }, [selectedWorkspace?.id]);

  if (!selectedWorkspace) {
    return (
      <div className="ws-settings__empty">
        Select a workspace to manage its settings.
      </div>
    );
  }

  const canEdit = currentRole === "Owner" || currentRole === "Admin";
  const canDelete = currentRole === "Owner";

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed === selectedWorkspace!.name) return;
    setSaving(true);
    setSaveError(null);
    setSaveSuccess(false);
    try {
      await workspaceService.update(selectedWorkspace!.id, { name: trimmed });
      await reloadWorkspaces();
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      setSaveError("Failed to save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await workspaceService.delete(selectedWorkspace!.id);
      setShowDeleteConfirm(false);
      await reloadWorkspaces();
      onDeleted();
    } catch {
      setDeleteError("Failed to delete workspace. Please try again.");
      setDeleting(false);
    }
  }

  return (
    <div className="ws-settings">
      <div className="ws-settings__section">
        <h2 className="ws-settings__section-title">General</h2>

        <div className="ws-settings__card">
          <form onSubmit={handleSave}>
            <label className="ws-settings__label" htmlFor="ws-name">
              Workspace name
            </label>
            <div className="ws-settings__field-row">
              <input
                id="ws-name"
                className="ws-settings__input"
                value={name}
                onChange={(e) => { setName(e.target.value); setSaveSuccess(false); }}
                maxLength={100}
                disabled={!canEdit || saving}
                placeholder="Workspace name"
              />
              {canEdit && (
                <button
                  type="submit"
                  className="ws-settings__save-btn"
                  disabled={saving || !name.trim() || name.trim() === selectedWorkspace.name}
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              )}
            </div>
            {saveSuccess && (
              <p className="ws-settings__success">Workspace name updated.</p>
            )}
            {saveError && (
              <p className="ws-settings__error">{saveError}</p>
            )}
            {!canEdit && (
              <p className="ws-settings__hint">Only owners and admins can rename this workspace.</p>
            )}
          </form>

          <div className="ws-settings__divider" />

          <div className="ws-settings__info-row">
            <span className="ws-settings__info-label">Slug</span>
            <code className="ws-settings__info-value ws-settings__info-value--mono">
              /{selectedWorkspace.slug}
            </code>
          </div>
          <div className="ws-settings__info-row">
            <span className="ws-settings__info-label">Workspace ID</span>
            <code className="ws-settings__info-value ws-settings__info-value--mono ws-settings__info-value--muted">
              {selectedWorkspace.id}
            </code>
          </div>
          <div className="ws-settings__info-row">
            <span className="ws-settings__info-label">Created</span>
            <span className="ws-settings__info-value">
              {new Date(selectedWorkspace.createdAt).toLocaleDateString("en-US", {
                year: "numeric", month: "long", day: "numeric",
              })}
            </span>
          </div>
        </div>
      </div>

      {canDelete && (
        <div className="ws-settings__section ws-settings__section--danger">
          <h2 className="ws-settings__section-title ws-settings__section-title--danger">
            Danger zone
          </h2>

          <div className="ws-settings__card ws-settings__card--danger">
            <div className="ws-settings__danger-row">
              <div>
                <strong className="ws-settings__danger-label">Delete this workspace</strong>
                <p className="ws-settings__danger-desc">
                  Permanently removes the workspace and all its collections, requests, and environments. This cannot be undone.
                </p>
              </div>
              <button
                type="button"
                className="ws-settings__delete-btn"
                onClick={() => setShowDeleteConfirm(true)}
              >
                Delete workspace
              </button>
            </div>
            {deleteError && (
              <p className="ws-settings__error ws-settings__error--mt">{deleteError}</p>
            )}
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <ConfirmDialog
          title={`Delete "${selectedWorkspace.name}"?`}
          description="This will permanently delete the workspace and all its data. This action cannot be undone."
          confirmLabel="Delete workspace"
          destructive
          loading={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => { if (!deleting) setShowDeleteConfirm(false); }}
        />
      )}
    </div>
  );
}
