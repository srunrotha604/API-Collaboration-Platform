import {
  HubConnection,
  HubConnectionBuilder,
  LogLevel,
} from "@microsoft/signalr";
import { tokenManager } from "../lib/api";
import type {
  NotificationConnectionStatus,
  WorkspaceNotification,
} from "./notification.types";
import { NotificationEvents } from "./notification-events";

type StatusListener = (status: NotificationConnectionStatus) => void;
type NotificationListener = (notification: WorkspaceNotification) => void;

// Generic event handler stored before connection is established
interface PendingHandler {
  event: string;
  handler: (...args: unknown[]) => void;
}

class NotificationConnectionManager {
  private connection: HubConnection | null = null;
  private status: NotificationConnectionStatus = "disconnected";
  private starting = false;
  private hubUrl: string | null = null;

  private readonly statusListeners = new Set<StatusListener>();
  private readonly notificationListeners = new Set<NotificationListener>();

  // Handlers registered before or after connection — applied to every new connection
  private readonly pendingHandlers: PendingHandler[] = [];

  private setStatus(status: NotificationConnectionStatus): void {
    this.status = status;
    this.statusListeners.forEach((fn) => fn(status));
  }

  getStatus(): NotificationConnectionStatus {
    return this.status;
  }

  onStatusChange(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  onNotification(listener: NotificationListener): () => void {
    this.notificationListeners.add(listener);
    return () => this.notificationListeners.delete(listener);
  }

  /**
   * Register a SignalR event handler. Returns a cleanup function.
   * Safe to call before start() — the handler is registered immediately
   * when the connection is built and preserved across reconnects.
   */
  on(event: string, handler: (...args: unknown[]) => void): () => void {
    this.pendingHandlers.push({ event, handler });
    this.connection?.on(event, handler);

    return () => {
      const idx = this.pendingHandlers.findIndex(
        (h) => h.event === event && h.handler === handler,
      );
      if (idx >= 0) this.pendingHandlers.splice(idx, 1);
      this.connection?.off(event, handler);
    };
  }

  /**
   * Invoke a hub method. Rejects if the connection is not established.
   */
  async invoke<T = void>(method: string, ...args: unknown[]): Promise<T> {
    if (!this.connection) {
      throw new Error(
        `Cannot invoke "${method}": SignalR connection is not established.`,
      );
    }
    return this.connection.invoke<T>(method, ...args);
  }

  /** Re-start using the last known hub URL. No-op if already connected or no URL stored. */
  async restart(): Promise<void> {
    if (!this.hubUrl || this.connection !== null || this.starting) return;
    await this.start(this.hubUrl);
  }

  async start(hubUrl: string): Promise<void> {
    this.hubUrl = hubUrl;
    if (this.connection !== null || this.starting) return;

    this.starting = true;
    this.setStatus("connecting");

    try {
      const connection = new HubConnectionBuilder()
        .withUrl(hubUrl, {
          accessTokenFactory: () =>
            tokenManager.getAccessToken().then((t) => t ?? ""),
        })
        .withAutomaticReconnect()
        .configureLogging(LogLevel.Warning)
        .build();

      // Apply all pre-registered handlers to the new connection object
      for (const { event, handler } of this.pendingHandlers) {
        connection.on(event, handler);
      }

      connection.on(
        NotificationEvents.WorkspaceNotificationReceived,
        (notification: WorkspaceNotification) => {
          this.notificationListeners.forEach((fn) => fn(notification));
        },
      );

      connection.onreconnecting(() => this.setStatus("reconnecting"));
      connection.onreconnected(() => this.setStatus("connected"));
      connection.onclose(() => {
        this.connection = null;
        this.setStatus("disconnected");
      });

      await connection.start();
      this.connection = connection;
      this.setStatus("connected");
    } catch {
      this.setStatus("disconnected");
    } finally {
      this.starting = false;
    }
  }

  async stop(): Promise<void> {
    const conn = this.connection;
    this.connection = null;
    this.starting = false;

    if (conn) {
      this.setStatus("disconnected");
      try {
        await conn.stop();
      } catch {
        // ignore stop errors
      }
    }
  }
}

export const notificationConnection = new NotificationConnectionManager();
