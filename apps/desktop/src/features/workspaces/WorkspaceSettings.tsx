import { useEffect, useState, type FormEvent } from "react";
import { workspaceService } from "../../lib/api";
import { useWorkspace } from "../../contexts/WorkspaceContext";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";

export function WorkspaceSettings() {
  const { selectedWorkspace, reloadWorkspaces, currentRole } = useWorkspace();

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
    return <p>Select a workspace first.</p>;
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

  return (
    <section>
      <h1>Workspace settings</h1>
      <p>Manage your workspace information.</p>

      <form onSubmit={handleSubmit}>
        <label>
          Workspace name
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={100}
          />
        </label>

        <label>
          Workspace slug
          <input
            value={selectedWorkspace.slug}
            readOnly
            disabled
          />
        </label>

        {error && <p role="alert">{error}</p>}
        {success && <p>Workspace updated successfully.</p>}

        {canManageWorkspace ? (
          <button type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save changes"}
          </button>
        ) : (
          <p>You don't have permission to manage workspace settings.</p>
        )}
      </form>

      {canManageWorkspace && (
        <button
          type="button"
          onClick={() => setShowDeleteDialog(true)}
        >
          Delete workspace
        </button>
      )}

      {deleteError && <p role="alert">{deleteError}</p>}

      {showDeleteDialog && (
        <ConfirmDialog
          title="Delete workspace?"
          message={`Are you sure you want to delete "${selectedWorkspace.name}"? This action cannot be undone.`}
          confirmLabel="Delete workspace"
          loading={deleting}
          onConfirm={handleDelete}
          onCancel={() => setShowDeleteDialog(false)}
        />
      )}
    </section>
  );
}
