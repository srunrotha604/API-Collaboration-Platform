import { useCallback, useEffect, useState } from "react";
import {
  AppLayout,
  AuthLoading,
  type WorkspaceSection,
} from "@apihub/ui";
import type { AuthPage } from "@apihub/ui";

import type { WorkspaceListItem, WorkspaceMemberListItem } from "@apihub/api-client";
import { useAuth } from "./providers/AuthProvider";
import { DesktopAuthScreen } from "../features/auth/DesktopAuthScreen";
import { LandingPage } from "../features/landing/LandingPage";
import { Sidebar } from "../components/layout/Sidebar";
import { Header } from "../components/layout/Header";
import { WorkspacePage } from "../features/workspace/WorkspacePage";
import { WorkspaceProvider } from "../contexts/WorkspaceContext";
import { CreateWorkspaceForm } from "../features/workspaces/CreateWorkspaceForm";
import { AcceptInvitation } from "../features/workspaces/AcceptInvitation";
import { initializeDeepLinks } from "../lib/deep-link";
import { workspaceService, workspaceMemberService } from "../lib/api";

export default function App() {
  const { user, loading } = useAuth();

  const [unauthView, setUnauthView] = useState<"landing" | "auth">("landing");
  const [authInitialPage, setAuthInitialPage] = useState<AuthPage>("login");

  const [activeSection, setActiveSection] =
    useState<WorkspaceSection>("overview");

  const [workspaces, setWorkspaces] = useState<WorkspaceListItem[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] =
    useState<string | null>(null);
  const [workspacesLoading, setWorkspacesLoading] = useState(true);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);
  const [workspaceMembers, setWorkspaceMembers] =
    useState<WorkspaceMemberListItem[]>([]);
  const [pendingInvitationToken, setPendingInvitationToken] =
    useState<string | null>(null);

  const loadWorkspaces = useCallback(async () => {
    try {
      setWorkspacesLoading(true);
      setWorkspaceError(null);

      const result = await workspaceService.list();

      setWorkspaces(result);

      setSelectedWorkspaceId((currentId) => {
        if (currentId && result.some((w) => w.id === currentId)) {
          return currentId;
        }
        return result[0]?.id ?? null;
      });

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
    let unlisten: (() => void) | undefined;
    let cancelled = false;

    initializeDeepLinks((token) => {
      setPendingInvitationToken(token);
    })
      .then((cleanup) => {
        if (cancelled) {
          cleanup();
        } else {
          unlisten = cleanup;
        }
      })
      .catch((error) => {
        console.error("Failed to initialize deep links:", error);
      });

    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    void loadWorkspaces();
  }, [user, loadWorkspaces]);

  useEffect(() => {
    if (!selectedWorkspaceId) {
      setWorkspaceMembers([]);
      return;
    }

    let cancelled = false;

    async function loadMembers() {
      try {
        const result = await workspaceMemberService.list(
          selectedWorkspaceId!
        );

        if (!cancelled) {
          setWorkspaceMembers(result);
        }
      } catch {
        if (!cancelled) {
          setWorkspaceMembers([]);
        }
      }
    }

    void loadMembers();

    return () => {
      cancelled = true;
    };
  }, [selectedWorkspaceId]);

  if (loading) {
    return <AuthLoading />;
  }

  if (!user) {
    if (unauthView === "landing") {
      return (
        <LandingPage
          onGetStarted={() => {
            setAuthInitialPage("register");
            setUnauthView("auth");
          }}
          onSignIn={() => {
            setAuthInitialPage("login");
            setUnauthView("auth");
          }}
        />
      );
    }
    return (
      <DesktopAuthScreen
        initialPage={authInitialPage}
        onBack={() => setUnauthView("landing")}
      />
    );
  }

  if (pendingInvitationToken) {
    return (
      <AcceptInvitation
        token={pendingInvitationToken}
        onAccepted={async (workspaceId) => {
          setPendingInvitationToken(null);
          await loadWorkspaces();
          setSelectedWorkspaceId(workspaceId);
        }}
        onDismiss={() => setPendingInvitationToken(null)}
      />
    );
  }

  return (
    <WorkspaceProvider
      workspaces={workspaces}
      selectedWorkspaceId={selectedWorkspaceId}
      setSelectedWorkspaceId={setSelectedWorkspaceId}
      loading={workspacesLoading}
      error={workspaceError}
      reloadWorkspaces={async () => { await loadWorkspaces(); }}
      members={workspaceMembers}
      currentUserId={user.userId}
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
