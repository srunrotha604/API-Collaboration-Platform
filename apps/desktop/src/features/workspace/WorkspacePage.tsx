import "./WorkspacePage.css";
import { WorkspaceOverview } from "../workspaces/WorkspaceOverview";
import { WorkspaceSettings } from "../workspaces/WorkspaceSettings";
import { WorkspaceMemberManagement } from "../workspaces/WorkspaceMemberManagement";
import { WorkspaceInvitations } from "../workspaces/WorkspaceInvitations";
import { CollectionExplorer } from "../../components/collections/CollectionExplorer";
import { EnvironmentManager } from "../../components/environments/EnvironmentManager";
import { SettingsPage } from "../../pages/settings/SettingsPage";
import { useWorkspace } from "../../contexts/WorkspaceContext";
import { useNavigation } from "../../contexts/NavigationContext";

export function WorkspacePage() {
  const { selectedWorkspace } = useWorkspace();
  const { currentDestination } = useNavigation();

  const dest = currentDestination;

  switch (dest.type) {
    case "workspace-overview":
      return <div className="wp-scroll"><WorkspaceOverview /></div>;

    case "workspace-members":
      return <div className="wp-scroll"><WorkspaceMemberManagement /></div>;

    case "workspace-settings":
      return <div className="wp-scroll"><WorkspaceSettings /></div>;

    case "workspace-history":
      return <div className="wp-scroll">History coming soon</div>;

    case "workspace-invitations":
      return <div className="wp-scroll"><WorkspaceInvitations /></div>;

    case "workspace-environments":
      return selectedWorkspace ? (
        <EnvironmentManager
          workspaceId={selectedWorkspace.id}
          focusEnvId={dest.focusEnvId}
        />
      ) : (
        <div className="wp-scroll">Select a workspace to manage environments.</div>
      );

    case "collection-explorer":
    case "collection-analytics":
    case "request-editor":
      return selectedWorkspace ? (
        <CollectionExplorer workspaceId={selectedWorkspace.id} />
      ) : (
        <div className="wp-scroll">Select a workspace to view collections.</div>
      );

    case "app-settings":
      return <SettingsPage initialSection={dest.section} />;

    default:
      return <div className="wp-scroll"><WorkspaceOverview /></div>;
  }
}
