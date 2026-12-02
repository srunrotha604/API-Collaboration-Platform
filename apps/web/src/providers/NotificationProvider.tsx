"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { workspaceNotificationService } from "@/lib/api";
import { useAuth } from "@/providers/AuthProvider";
import { useWorkspace } from "@/providers/WorkspaceProvider";
import { useRealtime } from "@/providers/RealtimeProvider";
import type { WorkspaceNotificationPayload } from "@/lib/signalr/realtime-event-types";
import type { WorkspaceNotificationItem } from "@apihub/api-client";

// ── Browser notification permission helpers ────────────────────────────────

type BrowserPermission = "default" | "granted" | "denied" | "unsupported";

function readBrowserPermission(): BrowserPermission {
  if (typeof window === "undefined" || !("Notification" in window))
    return "unsupported";
  return Notification.permission as BrowserPermission;
}

const BROWSER_NOTIF_PREF_KEY = "apihub:notif:browser-enabled";

function readBrowserNotifPref(): boolean {
  try {
    return localStorage.getItem(BROWSER_NOTIF_PREF_KEY) === "true";
  } catch {
    return false;
  }
}

function writeBrowserNotifPref(enabled: boolean): void {
  try {
    localStorage.setItem(BROWSER_NOTIF_PREF_KEY, String(enabled));
  } catch { /* ignore */ }
}

// ── Context types ──────────────────────────────────────────────────────────

interface NotificationContextValue {
  notifications: WorkspaceNotificationItem[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  browserPermission: BrowserPermission;
  browserNotificationsEnabled: boolean;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  requestBrowserPermission: () => Promise<void>;
  setBrowserNotificationsEnabled: (enabled: boolean) => void;
  reload: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { selectedWorkspaceId } = useWorkspace();
  const { connection } = useRealtime();

  const [notifications, setNotifications] = useState<WorkspaceNotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [browserPermission, setBrowserPermission] = useState<BrowserPermission>(
    readBrowserPermission
  );
  const [browserNotificationsEnabled, setBrowserNotificationsEnabledState] =
    useState<boolean>(readBrowserNotifPref);

  // Track loaded notification IDs to prevent duplicates from reconnect.
  const loadedIdsRef = useRef<Set<string>>(new Set());
  const workspaceIdRef = useRef<string | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  // ── Fetch notifications ──────────────────────────────────────────────────

  const fetchNotifications = useCallback(async (workspaceId: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await workspaceNotificationService.list(workspaceId, 1, 50);
      const items = result.items;
      setNotifications(items);
      loadedIdsRef.current = new Set(items.map((n) => n.id));
    } catch {
      setError("Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Reload the current workspace's notifications.
  const reload = useCallback(() => {
    if (workspaceIdRef.current) {
      void fetchNotifications(workspaceIdRef.current);
    }
  }, [fetchNotifications]);

  // ── Workspace change ─────────────────────────────────────────────────────

  useEffect(() => {
    workspaceIdRef.current = selectedWorkspaceId;
    setNotifications([]);
    loadedIdsRef.current = new Set();
    setError(null);

    if (!user || !selectedWorkspaceId) return;

    void fetchNotifications(selectedWorkspaceId);
  }, [user, selectedWorkspaceId, fetchNotifications]);

  // Clear on logout.
  useEffect(() => {
    if (!user) {
      setNotifications([]);
      loadedIdsRef.current = new Set();
      setError(null);
      workspaceIdRef.current = null;
    }
  }, [user]);

  // ── Real-time subscription ───────────────────────────────────────────────

  useEffect(() => {
    if (!connection) return;

    function handleNotification(payload: WorkspaceNotificationPayload) {
      // Drop if already present (reconnection replay guard).
      if (loadedIdsRef.current.has(payload.id)) return;
      loadedIdsRef.current.add(payload.id);

      const item: WorkspaceNotificationItem = { ...payload };
      setNotifications((prev) => [item, ...prev]);

      // Fire browser notification if permission is granted and user opted in.
      if (
        browserNotificationsEnabledRef.current &&
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification("APIHub", {
            body: payload.message,
            tag: payload.id,
            silent: true,
          });
        } catch { /* ignore */ }
      }
    }

    connection.on("WorkspaceNotificationReceived", handleNotification);
    return () => {
      connection.off("WorkspaceNotificationReceived", handleNotification);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connection]);

  // Use a ref so the SignalR callback can read the latest preference without
  // re-registering the handler on every preference change.
  const browserNotificationsEnabledRef = useRef(browserNotificationsEnabled);
  useEffect(() => {
    browserNotificationsEnabledRef.current = browserNotificationsEnabled;
  }, [browserNotificationsEnabled]);

  // ── Actions ──────────────────────────────────────────────────────────────

  const markAsRead = useCallback(async (notificationId: string) => {
    const wsId = workspaceIdRef.current;
    if (!wsId) return;
    try {
      await workspaceNotificationService.markAsRead(wsId, notificationId);
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === notificationId
            ? { ...n, isRead: true, readAt: new Date().toISOString() }
            : n
        )
      );
    } catch { /* ignore */ }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const wsId = workspaceIdRef.current;
    if (!wsId) return;
    try {
      await workspaceNotificationService.markAllAsRead(wsId);
      const now = new Date().toISOString();
      setNotifications((prev) =>
        prev.map((n) =>
          n.isRead ? n : { ...n, isRead: true, readAt: now }
        )
      );
    } catch { /* ignore */ }
  }, []);

  // ── Browser notification permission ──────────────────────────────────────

  const requestBrowserPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setBrowserPermission(result as BrowserPermission);
    if (result === "granted") {
      setBrowserNotificationsEnabledState(true);
      writeBrowserNotifPref(true);
    }
  }, []);

  const setBrowserNotificationsEnabled = useCallback((enabled: boolean) => {
    setBrowserNotificationsEnabledState(enabled);
    writeBrowserNotifPref(enabled);
  }, []);

  const contextValue = useMemo<NotificationContextValue>(() => ({
    notifications,
    unreadCount,
    loading,
    error,
    browserPermission,
    browserNotificationsEnabled,
    markAsRead,
    markAllAsRead,
    requestBrowserPermission,
    setBrowserNotificationsEnabled,
    reload,
  }), [
    notifications,
    unreadCount,
    loading,
    error,
    browserPermission,
    browserNotificationsEnabled,
    markAsRead,
    markAllAsRead,
    requestBrowserPermission,
    setBrowserNotificationsEnabled,
    reload,
  ]);

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx)
    throw new Error("useNotifications must be used inside NotificationProvider");
  return ctx;
}
