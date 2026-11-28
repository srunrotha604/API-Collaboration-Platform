"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { WorkspaceListItem, WorkspaceMemberListItem } from "@apihub/api-client";
import type { Workspace } from "@apihub/types";
import { workspaceService, workspaceMemberService } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";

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

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  const [workspaces, setWorkspaces] = useState<WorkspaceListItem[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [members, setMembers] = useState<WorkspaceMemberListItem[]>([]);

  const reloadWorkspaces = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await workspaceService.list();
      setWorkspaces(list);
      setSelectedWorkspaceId((cur) => {
        if (cur && list.some((w) => w.id === cur)) return cur;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load workspaces.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void reloadWorkspaces();
  }, [user, reloadWorkspaces]);

  useEffect(() => {
    if (!selectedWorkspaceId) {
      setMembers([]);
      return;
    }
    let cancelled = false;
    workspaceMemberService
      .list(selectedWorkspaceId)
      .then((list) => { if (!cancelled) setMembers(list); })
      .catch(() => { if (!cancelled) setMembers([]); });
    return () => { cancelled = true; };
  }, [selectedWorkspaceId]);

  const selectedWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId) ?? null;
  const updateWorkspace = useCallback(() => { void reloadWorkspaces(); }, [reloadWorkspaces]);
  const currentMembership = members.find((m) => m.userId === user?.userId) ?? null;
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
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
