import type { WorkspaceSection } from "@apihub/ui";
import type { NavigationDestination } from "./navigation.types";

export function destinationToSection(dest: NavigationDestination): WorkspaceSection | null {
  switch (dest.type) {
    case "workspace-overview": return "overview";
    case "workspace-members": return "members";
    case "workspace-settings": return "settings";
    case "workspace-environments": return "environments";
    case "workspace-history": return "history";
    case "workspace-invitations": return "invitations";
    case "collection-explorer":
    case "collection-analytics":
    case "request-editor": return "collections";
    case "app-settings": return null;
  }
}

export function sectionToDestination(section: WorkspaceSection): NavigationDestination {
  switch (section) {
    case "overview": return { type: "workspace-overview" };
    case "members": return { type: "workspace-members" };
    case "settings": return { type: "workspace-settings" };
    case "environments": return { type: "workspace-environments" };
    case "history": return { type: "workspace-history" };
    case "invitations": return { type: "workspace-invitations" };
    case "collections": return { type: "collection-explorer" };
  }
}

export function destinationsEqual(
  a: NavigationDestination,
  b: NavigationDestination,
): boolean {
  if (a.type !== b.type) return false;
  switch (a.type) {
    case "collection-analytics":
      return (b as typeof a).collectionId === a.collectionId;
    case "request-editor":
      return (
        (b as typeof a).collectionId === a.collectionId &&
        (b as typeof a).requestId === a.requestId
      );
    case "workspace-environments":
      return (b as typeof a).focusEnvId === a.focusEnvId;
    default:
      return true;
  }
}
