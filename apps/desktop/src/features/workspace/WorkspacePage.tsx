import type { WorkspaceSection } from "@apihub/ui";
import { WorkspaceOverview } from "../workspaces/WorkspaceOverview";
import { WorkspaceSettings } from "../workspaces/WorkspaceSettings";
import { WorkspaceMemberManagement } from "../workspaces/WorkspaceMemberManagement";
import { WorkspaceInvitations } from "../workspaces/WorkspaceInvitations";
import { CollectionExplorer } from "../../components/collections/CollectionExplorer";
import { useWorkspace } from "../../contexts/WorkspaceContext";

interface WorkspacePageProps {
  section: WorkspaceSection;
}

export function WorkspacePage({ section }: WorkspacePageProps) {
  const { selectedWorkspace } = useWorkspace();

  switch (section) {
    case "overview":
      return <WorkspaceOverview />;

    case "collections":
      return selectedWorkspace ? (
        <CollectionExplorer workspaceId={selectedWorkspace.id} />
      ) : (
        <div>Select a workspace to view collections.</div>
      );

    case "environments":
      return <div>Environments coming soon</div>;

    case "history":
      return <div>History coming soon</div>;

    case "members":
      return <WorkspaceMemberManagement />;

    case "invitations":
      return <WorkspaceInvitations />;

    case "settings":
      return <WorkspaceSettings />;

    default:
      return <WorkspaceOverview />;
  }
}
