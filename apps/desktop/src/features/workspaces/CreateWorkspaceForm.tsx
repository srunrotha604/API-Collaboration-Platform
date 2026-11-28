import { useState, type FormEvent } from "react";
import type { Workspace } from "@apihub/types";
import { workspaceService } from "../../lib/api";
import "./CreateWorkspaceForm.css";

interface CreateWorkspaceFormProps {
  onCreated: (workspace: Workspace) => void;
  onCancel: () => void;
  modal?: boolean;
}

export function CreateWorkspaceForm({
  onCreated,
  onCancel,
  modal = false,
}: CreateWorkspaceFormProps) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!name.trim()) {
      setError("Workspace name is required.");
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const workspace = await workspaceService.create({
        name: name.trim(),
      });

      onCreated(workspace);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to create workspace."
      );
    } finally {
      setLoading(false);
    }
  }

  const form = (
    <form onSubmit={handleSubmit} className="create-workspace-form">
      <h2>Create workspace</h2>

      <label>
        Workspace name
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="My Company"
          required
          maxLength={100}
          autoFocus
        />
      </label>

      {error && <p role="alert">{error}</p>}

      <div className="create-workspace-form__actions">
        <button type="button" onClick={onCancel} disabled={loading}>
          Cancel
        </button>

        <button type="submit" disabled={loading}>
          {loading ? "Creating..." : "Create workspace"}
        </button>
      </div>
    </form>
  );

  if (modal) {
    return (
      <div
        className="create-workspace-modal"
        onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }}
      >
        {form}
      </div>
    );
  }

  return form;
}
