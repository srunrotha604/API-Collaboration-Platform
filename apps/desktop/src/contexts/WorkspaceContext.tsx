import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

import type { WorkspaceListItem, WorkspaceMemberListItem } from "@apihub/api-client";
import type { Workspace } from "@apihub/types";

interface WorkspaceContextValue {
  workspaces: WorkspaceListItem[];
  selectedWorkspaceId: string | null;
  selectedWorkspace: WorkspaceListItem | null;
  setSelectedWorkspaceId: (id: string) => void;
  loading: boolean;
  error: string | null;
  reloadWorkspaces: () => Promise<void>;
  updateWorkspace: (workspace: Workspace) => void;
  members: WorkspaceMemberListItem[];
  currentMembership: WorkspaceMemberListItem | null;
  currentRole: WorkspaceMemberListItem["role"] | null;
}

const WorkspaceContext =
  createContext<WorkspaceContextValue | undefined>(undefined);

interface WorkspaceProviderProps {
  children: ReactNode;
  workspaces: WorkspaceListItem[];
  selectedWorkspaceId: string | null;
  setSelectedWorkspaceId: (id: string) => void;
  loading: boolean;
  error: string | null;
  reloadWorkspaces: () => Promise<void>;
  members: WorkspaceMemberListItem[];
  currentUserId: string;
}

export function WorkspaceProvider({
  children,
  workspaces,
  selectedWorkspaceId,
  setSelectedWorkspaceId,
  loading,
  error,
  reloadWorkspaces,
  members,
  currentUserId,
}: WorkspaceProviderProps) {
  const selectedWorkspace =
    workspaces.find(
      (workspace) => workspace.id === selectedWorkspaceId
    ) ?? null;

  const updateWorkspace = (_workspace: Workspace) => {
    void reloadWorkspaces();
  };

  const currentMembership =
    members.find((member) => member.userId === currentUserId) ?? null;
  const currentRole = currentMembership?.role ?? null;

  return (
    <WorkspaceContext.Provider
      value={{
        workspaces,
        selectedWorkspaceId,
        selectedWorkspace,
        setSelectedWorkspaceId,
        loading,
        error,
        reloadWorkspaces,
        updateWorkspace,
        members,
        currentMembership,
        currentRole,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error(
      "useWorkspace must be used inside WorkspaceProvider"
    );
  }

  return context;
}
