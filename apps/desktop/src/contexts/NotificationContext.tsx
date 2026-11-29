import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { notificationConnection } from "../notifications/notification-connection";
import type {
  NotificationConnectionStatus,
  WorkspaceNotification,
} from "../notifications/notification.types";

interface NotificationContextValue {
  notifications: WorkspaceNotification[];
  unreadCount: number;
  connectionStatus: NotificationConnectionStatus;
  markAsRead: (id: string) => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

const MAX_NOTIFICATIONS = 200;

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState<WorkspaceNotification[]>(
    [],
  );
  const [connectionStatus, setConnectionStatus] =
    useState<NotificationConnectionStatus>(notificationConnection.getStatus());

  const seenIds = useRef(new Set<string>());

  useEffect(() => {
    const unsubStatus = notificationConnection.onStatusChange(setConnectionStatus);

    const unsubNotification = notificationConnection.onNotification(
      (notification) => {
        if (seenIds.current.has(notification.id)) return;
        seenIds.current.add(notification.id);

        setNotifications((prev) => {
          const next = [notification, ...prev];
          return next.length > MAX_NOTIFICATIONS
            ? next.slice(0, MAX_NOTIFICATIONS)
            : next;
        });
      },
    );

    return () => {
      unsubStatus();
      unsubNotification();
    };
  }, []);

  const markAsRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
  }, []);

  const clearAll = useCallback(() => {
    setNotifications([]);
    seenIds.current.clear();
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <NotificationContext.Provider
      value={{ notifications, unreadCount, connectionStatus, markAsRead, clearAll }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications(): NotificationContextValue {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotifications must be used within NotificationProvider",
    );
  }

  return context;
}
