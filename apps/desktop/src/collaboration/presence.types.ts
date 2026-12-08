
export interface WorkspaceMemberPresence {
  userId: string;
  displayName: string;
  email: string;
  connectedAt: string;
}

export interface PresenceChangedEvent {
  workspaceId: string;
  user: WorkspaceMemberPresence;
  status: "Online" | "Offline";
}

export interface WorkspaceActivityEvent {
  workspaceId: string;
  apiRequestId: string;
  userId: string;
  displayName: string;
  activity: "Typing" | "Editing";
}

export interface WorkspaceStateSnapshot {
  workspaceId: string;
  onlineUsers: WorkspaceMemberPresence[];
  activeActivities: WorkspaceActivityEvent[];
}
