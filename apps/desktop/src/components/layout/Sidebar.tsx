import {
  WorkspaceSidebar,
  WorkspaceSwitcher,
  type WorkspaceSection,
  type WorkspaceOption,
} from "@apihub/ui";

interface SidebarProps {
  activeSection: WorkspaceSection;
  onNavigate: (section: WorkspaceSection) => void;
  workspaces: WorkspaceOption[];
  selectedWorkspaceId: string | null;
  workspacesLoading: boolean;
  onWorkspaceChange: (workspaceId: string) => void;
  onCreateWorkspace: () => void;
}

export function Sidebar({
  activeSection,
  onNavigate,
  workspaces,
  selectedWorkspaceId,
  workspacesLoading,
  onWorkspaceChange,
  onCreateWorkspace,
}: SidebarProps) {
  return (
    <>
      <WorkspaceSwitcher
        workspaces={workspaces}
        selectedWorkspaceId={selectedWorkspaceId ?? ""}
        loading={workspacesLoading}
        onChange={onWorkspaceChange}
        onCreateWorkspace={onCreateWorkspace}
      />

      <WorkspaceSidebar
        activeSection={activeSection}
        onNavigate={onNavigate}
      />
    </>
  );
}
