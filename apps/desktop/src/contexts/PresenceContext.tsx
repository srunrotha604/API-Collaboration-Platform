import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { notificationConnection } from "../notifications/notification-connection";
import { presenceConnection } from "../collaboration/presence-connection";
import type {
  WorkspaceMemberPresence,
  WorkspaceActivityEvent,
} from "../collaboration/presence.types";
import type { NotificationConnectionStatus } from "../notifications/notification.types";
import { useWorkspace } from "./WorkspaceContext";

interface PresenceContextValue {
  onlineMembers: WorkspaceMemberPresence[];
  activeActivities: WorkspaceActivityEvent[];
  isLoading: boolean;
}

const PresenceContext = createContext<PresenceContextValue | null>(null);

export function PresenceProvider({ children }: { children: ReactNode }) {
  const { selectedWorkspaceId } = useWorkspace();

  const [onlineMembers, setOnlineMembers] = useState<WorkspaceMemberPresence[]>([]);
  const [activeActivities, setActiveActivities] = useState<WorkspaceActivityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [connectionStatus, setConnectionStatus] =
    useState<NotificationConnectionStatus>(notificationConnection.getStatus());

  // The workspace ID we have successfully joined on the server
  const serverJoinedRef = useRef<string | null>(null);

  // Track connection status changes
  useEffect(() => notificationConnection.onStatusChange(setConnectionStatus), []);

  // Invalidate server join when connection is lost so we re-join on reconnect
  useEffect(() => {
    if (connectionStatus === "reconnecting") {
      serverJoinedRef.current = null;
    }
    if (connectionStatus === "disconnected") {
      serverJoinedRef.current = null;
      setOnlineMembers([]);
      setActiveActivities([]);
    }
  }, [connectionStatus]);

  // Register presence event handlers once — they survive workspace switches
  useEffect(() => {
    const unJoined = presenceConnection.onUserJoined((event) => {
      if (event.workspaceId !== serverJoinedRef.current) return;
      setOnlineMembers((prev) => {
        if (prev.some((m) => m.userId === event.user.userId)) return prev;
        return [...prev, event.user];
      });
    });

    const unLeft = presenceConnection.onUserLeft((event) => {
      if (event.workspaceId !== serverJoinedRef.current) return;
      setOnlineMembers((prev) =>
        prev.filter((m) => m.userId !== event.user.userId),
      );
    });

    const unStarted = presenceConnection.onActivityStarted((event) => {
      if (event.workspaceId !== serverJoinedRef.current) return;
      setActiveActivities((prev) => {
        // Replace existing entry for same user+request+activity
        const filtered = prev.filter(
          (a) =>
            !(
              a.userId === event.userId &&
              a.apiRequestId === event.apiRequestId &&
              a.activity === event.activity
            ),
        );
        return [...filtered, event];
      });
    });

    const unStopped = presenceConnection.onActivityStopped((event) => {
      if (event.workspaceId !== serverJoinedRef.current) return;
      setActiveActivities((prev) =>
        prev.filter(
          (a) =>
            !(
              a.userId === event.userId &&
              a.apiRequestId === event.apiRequestId &&
              a.activity === event.activity
            ),
        ),
      );
    });

    return () => {
      unJoined();
      unLeft();
      unStarted();
      unStopped();
    };
  }, []);

  // Join/leave workspace when it changes or connection becomes available
  useEffect(() => {
    if (connectionStatus !== "connected") return;

    let cancelled = false;

    async function syncWorkspace() {
      const prevJoined = serverJoinedRef.current;

      // Leave the previous workspace if it changed
      if (prevJoined && prevJoined !== selectedWorkspaceId) {
        serverJoinedRef.current = null;
        try {
          await presenceConnection.leaveWorkspace(prevJoined);
        } catch {
          // Server will clean up on disconnect — safe to ignore
        }
      }

      if (!selectedWorkspaceId) {
        setOnlineMembers([]);
        setActiveActivities([]);
        return;
      }

      // Already joined this workspace on the current connection
      if (serverJoinedRef.current === selectedWorkspaceId) return;

      setIsLoading(true);

      try {
        const snapshot = await presenceConnection.joinWorkspace(selectedWorkspaceId);

        if (cancelled) return;

        serverJoinedRef.current = selectedWorkspaceId;
        setOnlineMembers(snapshot.onlineUsers);
        setActiveActivities(snapshot.activeActivities);
      } catch {
        if (!cancelled) {
          serverJoinedRef.current = null;
          setOnlineMembers([]);
          setActiveActivities([]);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void syncWorkspace();

    return () => {
      cancelled = true;
    };
  }, [selectedWorkspaceId, connectionStatus]);

  return (
    <PresenceContext.Provider value={{ onlineMembers, activeActivities, isLoading }}>
      {children}
    </PresenceContext.Provider>
  );
}

export function usePresence(): PresenceContextValue {
  const context = useContext(PresenceContext);
  if (!context) {
    throw new Error("usePresence must be used within PresenceProvider");
  }
  return context;
}

/** Returns activities for a specific request (for TypingIndicator). */
export function useRequestActivity(requestId: string): WorkspaceActivityEvent[] {
  const { activeActivities } = usePresence();
  return activeActivities.filter((a) => a.apiRequestId === requestId);
}
