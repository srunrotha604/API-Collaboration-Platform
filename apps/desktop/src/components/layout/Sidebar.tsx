import {
  WorkspaceSidebar,
  WorkspaceSwitcher,
  type WorkspaceOption,
} from "@apihub/ui";
import { useNavigation } from "../../contexts/NavigationContext";
import { destinationToSection, sectionToDestination } from "../../navigation/navigation.config";

interface SidebarProps {
  workspaces: WorkspaceOption[];
  selectedWorkspaceId: string | null;
  workspacesLoading: boolean;
  onWorkspaceChange: (workspaceId: string) => void;
  onCreateWorkspace: () => void;
}

export function Sidebar({
  workspaces,
  selectedWorkspaceId,
  workspacesLoading,
  onWorkspaceChange,
  onCreateWorkspace,
}: SidebarProps) {
  const { currentDestination, navigate } = useNavigation();
  const activeSection = destinationToSection(currentDestination);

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
        onNavigate={(section) => navigate(sectionToDestination(section))}
      />
    </>
  );
}
