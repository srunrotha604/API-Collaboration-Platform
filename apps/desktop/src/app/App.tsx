import type { AuthPage } from "@apihub/ui";
import {
  AppLayout,
  AuthLoading,
} from "@apihub/ui";
import { useCallback, useEffect, useRef, useState } from "react";

import type { WorkspaceListItem, WorkspaceMemberListItem } from "@apihub/api-client";
import { cacheManager } from "../cache/cache-manager";
import { CommandPalette } from "../components/commands/CommandPalette";
import { Header } from "../components/layout/Header";
import { Sidebar } from "../components/layout/Sidebar";
import { GlobalSearch } from "../components/search/GlobalSearch";
import { CommandProvider } from "../contexts/CommandContext";
import {
  KeyboardShortcutsProvider,
  useRegisterShortcut,
} from "../contexts/KeyboardShortcutsContext";
import { NavigationProvider } from "../contexts/NavigationContext";
import { NetworkProvider } from "../contexts/NetworkContext";
import { NotificationProvider } from "../contexts/NotificationContext";
import { PresenceProvider } from "../contexts/PresenceContext";
import { SettingsProvider } from "../contexts/SettingsContext";
import { SyncManagerProvider } from "../contexts/SyncManagerContext";
import { WorkspaceProvider } from "../contexts/WorkspaceContext";
import { WorkspaceSyncProvider } from "../contexts/WorkspaceSyncContext";
import { DesktopAuthScreen } from "../features/auth/DesktopAuthScreen";
import { LandingPage } from "../features/landing/LandingPage";
import { UpdateBanner } from "../components/layout/UpdateBanner";
import { WorkspacePage } from "../features/workspace/WorkspacePage";
import { AcceptInvitation } from "../features/workspaces/AcceptInvitation";
import { CreateWorkspaceForm } from "../features/workspaces/CreateWorkspaceForm";
import { workspaceMemberService, workspaceService } from "../lib/api";
import { initializeDeepLinks } from "../lib/deep-link";
import { networkService } from "../network/network.service";
import { performanceMonitor } from "../services/diagnostics/performance-monitor.service";
import { updateService } from "../services/app/update.service";
import { dataIntegrityService } from "../services/storage/data-integrity.service";
import { migrationManager } from "../services/storage/migration-manager.service";
import { loadSettings } from "../settings/settings.storage";
import { useAuth } from "./providers/AuthProvider";

function AppShortcuts({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  useRegisterShortcut(
    {
      id: "toggle-sidebar",
      label: "Toggle Sidebar",
      description: "Show or hide the sidebar",
      keys: ["mod+b"],
      category: "navigation",
      optional: true,
      execute: onToggleSidebar,
    },
    [onToggleSidebar],
  );
  return null;
}

function useStartupIntegrityCheck() {
  useEffect(() => {
    const wasRunning = localStorage.getItem("apihub_running") === "true";
    localStorage.setItem("apihub_running", "true");

    const runCheck = () => {
      void dataIntegrityService
        .checkDatabaseIntegrity()
        .then((result) => dataIntegrityService.recordIntegrityCheck(result))
        .catch(() => { /* non-critical */ });
    };

    if (wasRunning) {
      runCheck();
    } else {
      const id = setTimeout(runCheck, 3000);
      return () => clearTimeout(id);
    }

    function markCleanStop() {
      localStorage.setItem("apihub_running", "false");
    }
    window.addEventListener("beforeunload", markCleanStop);
    return () => {
      markCleanStop();
      window.removeEventListener("beforeunload", markCleanStop);
    };
  }, []);
}

function useStartupTiming() {
  useEffect(() => {
    performanceMonitor.markAppReady();
  }, []);
}

function useMigrationSetup() {
  useEffect(() => {
    void migrationManager.ensureReady().catch(() => { /* non-critical */ });
  }, []);
}

function useStartupUpdateCheck() {
  useEffect(() => {
    // Delay 10 s so the update check doesn't compete with app startup I/O.
    const timer = setTimeout(() => {
      const { updates } = loadSettings();
      if (updates.autoCheck && updateService.getUpdateStatus() === "idle") {
        void updateService.checkForUpdates(updates.releaseChannel);
      }
    }, 10_000);
    return () => clearTimeout(timer);
  }, []);
}

export default function App() {
  useStartupIntegrityCheck();
  useStartupTiming();
  useMigrationSetup();
  useStartupUpdateCheck();

  const { user, loading } = useAuth();

  const [unauthView, setUnauthView] = useState<"landing" | "auth">("landing");
  const [authInitialPage, setAuthInitialPage] = useState<AuthPage>("login");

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
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const toggleSidebar = useCallback(() => setSidebarHidden((v) => !v), []);

  const loadWorkspaces = useCallback(async () => {
    try {
      setWorkspacesLoading(true);
      setWorkspaceError(null);

      const isOffline = networkService.getStatus() !== "online" && networkService.getStatus() !== "checking";

      let result;
      if (isOffline) {
        result = user ? await cacheManager.getWorkspaces(user.userId).catch(() => []) : [];
      } else {
        result = await workspaceService.list();
        if (user) {
          void cacheManager.saveWorkspaces(user.userId, result).catch(() => {/* non-critical */});
        }
      }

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
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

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

  const prevUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (user) {
      prevUserIdRef.current = user.userId;
      void loadWorkspaces();
    } else if (prevUserIdRef.current) {
      // User logged out — clear their cached data
      void cacheManager.clearUserCache(prevUserIdRef.current).catch(() => {/* non-critical */});
      prevUserIdRef.current = null;
    }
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
        <>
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
          <UpdateBanner />
        </>
      );
    }
    return (
      <>
        <DesktopAuthScreen
          initialPage={authInitialPage}
          onBack={() => setUnauthView("landing")}
        />
        <UpdateBanner />
      </>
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
    <NetworkProvider>
    <NotificationProvider>
    <SettingsProvider>
    <KeyboardShortcutsProvider>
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
        <PresenceProvider>
        <WorkspaceSyncProvider>
        <SyncManagerProvider>
        <CommandProvider>
          <NavigationProvider workspaceId={selectedWorkspaceId}>
            <AppShortcuts onToggleSidebar={toggleSidebar} />

            <AppLayout
              sidebar={
                <Sidebar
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
              sidebarHidden={sidebarHidden}
            >
              <WorkspacePage />
            </AppLayout>

            <GlobalSearch />

            <CommandPalette
              onShowCreateWorkspace={() => setShowCreateWorkspace(true)}
              sidebarHidden={sidebarHidden}
              onToggleSidebar={toggleSidebar}
            />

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
          </NavigationProvider>
        </CommandProvider>
        </SyncManagerProvider>
        </WorkspaceSyncProvider>
        </PresenceProvider>
      </WorkspaceProvider>
    </KeyboardShortcutsProvider>
    </SettingsProvider>
    </NotificationProvider>
    </NetworkProvider>
  );
}
