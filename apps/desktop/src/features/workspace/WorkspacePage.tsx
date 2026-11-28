import type { WorkspaceSection } from "@apihub/ui";
import { WorkspaceOverview } from "../workspaces/WorkspaceOverview";
import { WorkspaceSettings } from "../workspaces/WorkspaceSettings";
import { WorkspaceMemberManagement } from "../workspaces/WorkspaceMemberManagement";
import { WorkspaceInvitations } from "../workspaces/WorkspaceInvitations";

interface WorkspacePageProps {
  section: WorkspaceSection;
}

export function WorkspacePage({ section }: WorkspacePageProps) {
  switch (section) {
    case "overview":
      return <WorkspaceOverview />;

    case "collections":
      return <div>Collections coming soon</div>;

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
