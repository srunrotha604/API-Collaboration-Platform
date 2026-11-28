import { useCallback, useEffect, useState } from "react";
import {
  AppLayout,
  AuthLoading,
  type WorkspaceSection,
} from "@apihub/ui";

import type { WorkspaceListItem } from "@apihub/api-client";
import { useAuth } from "./providers/AuthProvider";
import { DesktopAuthScreen } from "../features/auth/DesktopAuthScreen";
import { Sidebar } from "../components/layout/Sidebar";
import { Header } from "../components/layout/Header";
import { WorkspacePage } from "../features/workspace/WorkspacePage";
import { WorkspaceProvider } from "../contexts/WorkspaceContext";
import { CreateWorkspaceForm } from "../features/workspaces/CreateWorkspaceForm";
import { workspaceService } from "../lib/api";

export default function App() {
  const { user, loading } = useAuth();

  const [activeSection, setActiveSection] =
    useState<WorkspaceSection>("overview");

  const [workspaces, setWorkspaces] = useState<WorkspaceListItem[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] =
    useState<string | null>(null);
  const [workspacesLoading, setWorkspacesLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);

  const loadWorkspaces = useCallback(async () => {
    try {
      setWorkspacesLoading(true);
      setWorkspaceError(null);

      const result = await workspaceService.list();

      setWorkspaces(result);
      return result;
    } catch (error) {
      setWorkspaceError(
        error instanceof Error
          ? error.message
          : "Failed to load workspaces."
      );
      return [];
    } finally {
      setWorkspacesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    void loadWorkspaces().then((result) => {
      if (result.length > 0) {
        setSelectedWorkspaceId(result[0].id);
      }
    });
  }, [user, loadWorkspaces]);

  if (loading) {
    return <AuthLoading />;
  }

  if (!user) {
    return <DesktopAuthScreen />;
  }

  return (
    <WorkspaceProvider
      workspaces={workspaces}
      selectedWorkspaceId={selectedWorkspaceId}
      setSelectedWorkspaceId={setSelectedWorkspaceId}
      loading={workspacesLoading}
      error={workspaceError}
      reloadWorkspaces={async () => { await loadWorkspaces(); }}
    >
      <AppLayout
        sidebar={
          <Sidebar
            activeSection={activeSection}
            onNavigate={setActiveSection}
            workspaces={workspaces.map((workspace) => ({
              id: workspace.id,
              name: workspace.name,
              slug: workspace.slug,
            }))}
            selectedWorkspaceId={selectedWorkspaceId}
            workspacesLoading={workspacesLoading}
            onWorkspaceChange={setSelectedWorkspaceId}
            onCreateWorkspace={() => setShowCreateWorkspace(true)}
          />
        }
        header={<Header />}
      >
        <WorkspacePage section={activeSection} />
      </AppLayout>

      {showCreateWorkspace && (
        <CreateWorkspaceForm
          modal
          onCreated={async (workspace) => {
            setShowCreateWorkspace(false);
            await loadWorkspaces();
            setSelectedWorkspaceId(workspace.id);
          }}
          onCancel={() => setShowCreateWorkspace(false)}
        />
      )}
    </WorkspaceProvider>
  );
}
