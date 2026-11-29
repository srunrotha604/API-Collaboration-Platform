import { useEffect, useState, type FormEvent } from "react";
import "./WorkspaceSettings.css";
import { workspaceService } from "../../lib/api";
import { useWorkspace } from "../../contexts/WorkspaceContext";
import { useSettings } from "../../contexts/SettingsContext";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";

export function WorkspaceSettings() {
  const { selectedWorkspace, reloadWorkspaces, currentRole } = useWorkspace();
  const { settings } = useSettings();
  const { confirmBeforeDelete } = settings.general;

  const canManageWorkspace = currentRole === "Owner";

  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setName(selectedWorkspace?.name ?? "");
    setError(null);
    setSuccess(false);
  }, [selectedWorkspace]);

  if (!selectedWorkspace) {
    return <p className="ws-settings__no-perm">Select a workspace first.</p>;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setLoading(true);
      setError(null);
      setSuccess(false);

      await workspaceService.update(selectedWorkspace!.id, {
        name: name.trim(),
      });

      await reloadWorkspaces();
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update workspace."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete() {
    try {
      setDeleting(true);
      setDeleteError(null);

      await workspaceService.delete(selectedWorkspace!.id);

      setShowDeleteDialog(false);
      await reloadWorkspaces();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Failed to delete workspace."
      );
    } finally {
      setDeleting(false);
    }
  }

  function handleDeleteClick() {
    if (!confirmBeforeDelete) {
      void handleDelete();
    } else {
      setShowDeleteDialog(true);
    }
  }

  return (
    <div className="ws-settings">
      <header className="ws-settings__header">
        <h1 className="ws-settings__title">Workspace Settings</h1>
        <p className="ws-settings__subtitle">Manage your workspace information and preferences.</p>
      </header>

      <form onSubmit={handleSubmit}>
        <div className="ws-settings__card">
          <h2 className="ws-settings__card-title">General</h2>

          <div className="ws-settings__fields">
            <div className="ws-settings__field">
              <label className="ws-settings__label" htmlFor="ws-name">
                Workspace name
              </label>
              <input
                id="ws-name"
                className="ws-settings__input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={100}
                placeholder="My Workspace"
              />
            </div>

            <div className="ws-settings__field">
              <label className="ws-settings__label" htmlFor="ws-slug">
                Slug
              </label>
              <input
                id="ws-slug"
                className="ws-settings__input ws-settings__input--readonly"
                value={selectedWorkspace.slug}
                readOnly
                disabled
              />
              <p className="ws-settings__input-hint">Slugs cannot be changed after creation.</p>
            </div>
          </div>

          {error && <p className="ws-settings__error" role="alert">{error}</p>}
          {success && <p className="ws-settings__success">Workspace updated successfully.</p>}

          <div className="ws-settings__actions">
            {canManageWorkspace ? (
              <button className="ws-settings__save-btn" type="submit" disabled={loading}>
                {loading ? "Saving…" : "Save changes"}
              </button>
            ) : (
              <p className="ws-settings__no-perm">You don't have permission to manage workspace settings.</p>
            )}
          </div>
        </div>
      </form>

      {canManageWorkspace && (
        <div className="ws-settings__danger-card">
          <div className="ws-settings__danger-info">
            <p className="ws-settings__danger-title">Delete workspace</p>
            <p className="ws-settings__danger-desc">
              Permanently removes this workspace and all its data. This cannot be undone.
            </p>
          </div>
          <button
            type="button"
            className="ws-settings__delete-btn"
            onClick={handleDeleteClick}
          >
            Delete workspace
          </button>
        </div>
      )}

      {deleteError && <p className="ws-settings__error" role="alert" style={{ marginTop: 12 }}>{deleteError}</p>}

      {showDeleteDialog && (
        <ConfirmDialog
          title="Delete workspace?"
          description={`Are you sure you want to delete "${selectedWorkspace.name}"? This action cannot be undone.`}
          confirmLabel="Delete workspace"
          destructive
          loading={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setShowDeleteDialog(false)}
        />
      )}
    </div>
  );
}
