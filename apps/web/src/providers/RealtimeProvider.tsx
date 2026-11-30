"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { HubConnection } from "@microsoft/signalr";
import { WorkspaceConnectionManager } from "@/lib/signalr/workspace-manager";
import { tokenManager } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import { useWorkspace } from "@/providers/WorkspaceProvider";
import type { PresenceUserPayload } from "@/lib/signalr/realtime-event-types";

export type ConnectionStatus =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

interface RealtimeContextValue {
  connectionStatus: ConnectionStatus;
  onlineUsers: PresenceUserPayload[];
  connection: HubConnection | null;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { selectedWorkspaceId } = useWorkspace();

  const managerRef = useRef<WorkspaceConnectionManager | null>(null);
  const prevWorkspaceIdRef = useRef<string | null>(null);

  const [connection, setConnection] = useState<HubConnection | null>(null);
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const [onlineUsers, setOnlineUsers] = useState<PresenceUserPayload[]>([]);

  // Create / destroy the SignalR connection when auth state changes.
  useEffect(() => {
    if (!user) {
      if (managerRef.current) {
        void managerRef.current.disconnect();
        managerRef.current = null;
      }
      setConnection(null);
      setConnectionStatus("disconnected");
      setOnlineUsers([]);
      prevWorkspaceIdRef.current = null;
      return;
    }

    const manager = new WorkspaceConnectionManager(() =>
      tokenManager.getAccessToken().then((t) => t ?? "")
    );
    managerRef.current = manager;

    const conn = manager.getConnection();

    conn.onreconnecting(() => setConnectionStatus("reconnecting"));
    conn.onreconnected(() => setConnectionStatus("connected"));
    conn.onclose(() => setConnectionStatus("disconnected"));

    conn.on(
      "UserJoined",
      (evt: { workspaceId: string; user: PresenceUserPayload }) => {
        setOnlineUsers((prev) => {
          if (prev.some((u) => u.userId === evt.user.userId)) return prev;
          return [...prev, evt.user];
        });
      }
    );

    conn.on(
      "UserLeft",
      (evt: { workspaceId: string; user: PresenceUserPayload }) => {
        setOnlineUsers((prev) =>
          prev.filter((u) => u.userId !== evt.user.userId)
        );
      }
    );

    // Seed presence list when joining a workspace.
    manager.setWorkspaceUsersHandler((_workspaceId, users) => {
      setOnlineUsers(users as PresenceUserPayload[]);
    });

    setConnection(conn);
    setConnectionStatus("connecting");

    void manager
      .connect()
      .then(() => setConnectionStatus("connected"))
      .catch(() => setConnectionStatus("disconnected"));

    return () => {
      setConnection(null);
      setConnectionStatus("disconnected");
      setOnlineUsers([]);
      prevWorkspaceIdRef.current = null;
      void manager.disconnect();
      managerRef.current = null;
    };
  }, [user]);

  // Join / leave workspace when the selected workspace changes.
  useEffect(() => {
    const manager = managerRef.current;
    if (!manager || !user) return;

    const prevId = prevWorkspaceIdRef.current;
    const nextId = selectedWorkspaceId;

    if (prevId && prevId !== nextId) {
      void manager.leave(prevId);
      setOnlineUsers([]);
    }

    if (nextId) {
      void manager.join(nextId);
    }

    prevWorkspaceIdRef.current = nextId;
  }, [selectedWorkspaceId, user]);

  return (
    <RealtimeContext.Provider
      value={{ connectionStatus, onlineUsers, connection }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error("useRealtime must be used inside RealtimeProvider");
  return ctx;
}
