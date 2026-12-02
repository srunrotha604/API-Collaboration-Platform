"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { WorkspaceListItem, WorkspaceMemberListItem } from "@apihub/api-client";
import type { Workspace } from "@apihub/types";
import { workspaceService, workspaceMemberService } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";

const SELECTED_WS_KEY = "apihub:selected_workspace_id";

function readPersistedWorkspaceId(): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem(SELECTED_WS_KEY); } catch { return null; }
}

function persistWorkspaceId(id: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (id) localStorage.setItem(SELECTED_WS_KEY, id);
    else localStorage.removeItem(SELECTED_WS_KEY);
  } catch { /* ignore */ }
}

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
  membersLoading: boolean;
  reloadMembers: () => void;
  currentMembership: WorkspaceMemberListItem | null;
  currentRole: WorkspaceMemberListItem["role"] | null;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  const [workspaces, setWorkspaces] = useState<WorkspaceListItem[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [members, setMembers] = useState<WorkspaceMemberListItem[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [membersVersion, setMembersVersion] = useState(0);

  const setSelectedWorkspaceId = useCallback((id: string) => {
    setSelectedWorkspaceIdState(id);
    persistWorkspaceId(id);
  }, []);

  const reloadMembers = useCallback(() => {
    setMembersVersion((v) => v + 1);
  }, []);

  const reloadWorkspaces = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await workspaceService.list();
      setWorkspaces(list);
      setSelectedWorkspaceIdState((cur) => {
        // Prefer the currently selected ID, then the persisted one, then the first workspace.
        const persisted = readPersistedWorkspaceId();
        const preferred = cur ?? persisted;
        const valid = preferred && list.some((w) => w.id === preferred) ? preferred : (list[0]?.id ?? null);
        persistWorkspaceId(valid);
        return valid;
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
      setMembersLoading(false);
      return;
    }
    let cancelled = false;
    setMembersLoading(true);
    workspaceMemberService
      .list(selectedWorkspaceId)
      .then((list) => { if (!cancelled) { setMembers(list); setMembersLoading(false); } })
      .catch(() => { if (!cancelled) { setMembers([]); setMembersLoading(false); } });
    return () => { cancelled = true; };
  }, [selectedWorkspaceId, membersVersion]);

  const updateWorkspace = useCallback(() => { void reloadWorkspaces(); }, [reloadWorkspaces]);

  const contextValue = useMemo<WorkspaceContextValue>(() => {
    const selectedWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId) ?? null;
    const currentMembership = members.find((m) => m.userId === user?.userId) ?? null;
    const currentRole = currentMembership?.role ?? null;
    return {
      workspaces,
      selectedWorkspaceId,
      selectedWorkspace,
      setSelectedWorkspaceId,
      loading,
      error,
      reloadWorkspaces,
      updateWorkspace,
      members,
      membersLoading,
      reloadMembers,
      currentMembership,
      currentRole,
    };
  }, [
    workspaces,
    selectedWorkspaceId,
    setSelectedWorkspaceId,
    loading,
    error,
    reloadWorkspaces,
    updateWorkspace,
    members,
    membersLoading,
    reloadMembers,
    user?.userId,
  ]);

  return (
    <WorkspaceContext.Provider value={contextValue}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
