import "./WorkspaceOverview.css";
import { useState } from "react";
import { useWorkspace } from "../../contexts/WorkspaceContext";
import { WorkspaceMembers } from "./WorkspaceMembers";
import { CreateWorkspaceForm } from "./CreateWorkspaceForm";

export function WorkspaceOverview() {
  const {
    selectedWorkspace,
    loading,
    error,
    reloadWorkspaces,
    setSelectedWorkspaceId,
  } = useWorkspace();

  const [showCreateForm, setShowCreateForm] = useState(false);

  if (loading) {
    return <p>Loading workspace...</p>;
  }

  if (error) {
    return <p>Failed to load workspace: {error}</p>;
  }

  if (!selectedWorkspace) {
    return (
      <div>
        <h2>Create your first workspace</h2>
        <p>Workspaces help organize your API collections and team.</p>

        <button onClick={() => setShowCreateForm(true)}>
          Create workspace
        </button>

        {showCreateForm && (
          <CreateWorkspaceForm
            onCreated={async (workspace) => {
              setShowCreateForm(false);
              await reloadWorkspaces();
              setSelectedWorkspaceId(workspace.id);
            }}
            onCancel={() => setShowCreateForm(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="workspace-overview">
      <header>
        <h1>{selectedWorkspace.name}</h1>
        <p>Workspace overview</p>
      </header>

      <section className="workspace-overview__details">
        <div>
          <span>Workspace ID</span>
          <strong>{selectedWorkspace.id}</strong>
        </div>

        <div>
          <span>Workspace slug</span>
          <strong>{selectedWorkspace.slug}</strong>
        </div>

        <div>
          <span>Created</span>
          <strong>
            {selectedWorkspace.createdAt
              ? new Date(selectedWorkspace.createdAt).toLocaleDateString()
              : "—"}
          </strong>
        </div>
      </section>

      <WorkspaceMembers workspaceId={selectedWorkspace.id} />
    </div>
  );
}
