import type { WorkspaceSection } from "@apihub/ui";
import { WorkspaceOverview } from "../workspaces/WorkspaceOverview";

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

    default:
      return <WorkspaceOverview />;
  }
}
