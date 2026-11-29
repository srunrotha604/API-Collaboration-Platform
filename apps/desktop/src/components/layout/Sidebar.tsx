import "./Sidebar.css";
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

function SettingsGearIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  );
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
  const isOnSettings = currentDestination.type === "app-settings";

  return (
    <div className="sidebar-shell">
      <div className="sidebar-shell__top">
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
      </div>

      <div className="sidebar-shell__bottom">
        <button
          type="button"
          className={[
            "sidebar-shell__settings-btn",
            isOnSettings ? "sidebar-shell__settings-btn--active" : "",
          ].filter(Boolean).join(" ")}
          aria-current={isOnSettings ? "page" : undefined}
          onClick={() => navigate({ type: "app-settings" })}
        >
          <span className="sidebar-shell__settings-icon"><SettingsGearIcon /></span>
          App Settings
        </button>
      </div>
    </div>
  );
}
