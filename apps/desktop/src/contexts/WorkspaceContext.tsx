import {
  createContext,
  useContext,
  type ReactNode,
} from "react";

import type { WorkspaceListItem } from "@apihub/api-client";

interface WorkspaceContextValue {
  workspaces: WorkspaceListItem[];
  selectedWorkspaceId: string | null;
  selectedWorkspace: WorkspaceListItem | null;
  setSelectedWorkspaceId: (id: string) => void;
  loading: boolean;
  error: string | null;
  reloadWorkspaces: () => Promise<void>;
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
}

export function WorkspaceProvider({
  children,
  workspaces,
  selectedWorkspaceId,
  setSelectedWorkspaceId,
  loading,
  error,
  reloadWorkspaces,
}: WorkspaceProviderProps) {
  const selectedWorkspace =
    workspaces.find(
      (workspace) => workspace.id === selectedWorkspaceId
    ) ?? null;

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
