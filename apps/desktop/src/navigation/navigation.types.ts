import type { SettingsSection } from "../pages/settings/settings-navigation";

export type { SettingsSection };

export type NavigationDestination =
  | { type: "workspace-overview" }
  | { type: "workspace-members" }
  | { type: "workspace-settings" }
  | { type: "workspace-environments"; focusEnvId?: string }
  | { type: "workspace-history" }
  | { type: "workspace-invitations" }
  | { type: "collection-explorer" }
  | { type: "collection-analytics"; collectionId: string; collectionName: string }
  | { type: "request-editor"; collectionId: string; requestId: string }
  | { type: "app-settings"; section?: SettingsSection };
