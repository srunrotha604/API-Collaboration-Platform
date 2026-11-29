import { networkMonitor } from "./network-monitor";
import type { NetworkStatus } from "./network.types";

const BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8080") as string;
const HEALTH_URL = `${BASE_URL.replace(/\/$/, "")}/health/live`;
const CHECK_INTERVAL_MS = 30_000;
const PING_TIMEOUT_MS  = 10_000;

type StatusHandler = (status: NetworkStatus) => void;

class NetworkService {
  private status: NetworkStatus = "checking";
  private checking = false;
  private initialized = false;
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private readonly handlers = new Set<StatusHandler>();

  getStatus(): NetworkStatus {
    return this.status;
  }

  onStatus(handler: StatusHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  private setStatus(status: NetworkStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.handlers.forEach((h) => h(status));
  }

  private async pingHealth(): Promise<boolean> {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), PING_TIMEOUT_MS);
      try {
        const res = await fetch(HEALTH_URL, {
          method: "GET",
          signal: ctrl.signal,
          cache:  "no-store",
        });
        return res.ok;
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return false;
    }
  }

  async check(): Promise<void> {
    if (this.checking) return;
    this.checking = true;
    this.setStatus("checking");

    try {
      if (!networkMonitor.isOnline) {
        this.setStatus("offline");
        return;
      }
      const reachable = await this.pingHealth();
      this.setStatus(reachable ? "online" : "server-unavailable");
    } finally {
      this.checking = false;
    }
  }

  initialize(): void {
    if (this.initialized) return;
    this.initialized = true;

    networkMonitor.start();

    networkMonitor.onChange((isOnline) => {
      if (!isOnline) {
        this.setStatus("offline");
      } else {
        // Browser says online — verify with an actual ping
        void this.check();
      }
    });

    void this.check();

    this.intervalId = setInterval(() => {
      // Skip while offline (no point pinging) or already checking
      if (this.status !== "offline") void this.check();
    }, CHECK_INTERVAL_MS);
  }

  destroy(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    networkMonitor.stop();
    this.initialized = false;
  }
}

export const networkService = new NetworkService();
