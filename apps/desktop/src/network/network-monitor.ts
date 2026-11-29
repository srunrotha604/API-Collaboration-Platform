type BrowserNetworkHandler = (isOnline: boolean) => void;

class NetworkMonitor {
  private listening = false;
  private readonly handlers = new Set<BrowserNetworkHandler>();

  private readonly onOnline  = () => this.emit(true);
  private readonly onOffline = () => this.emit(false);

  private emit(isOnline: boolean): void {
    this.handlers.forEach((h) => h(isOnline));
  }

  get isOnline(): boolean {
    return navigator.onLine;
  }

  start(): void {
    if (this.listening) return;
    this.listening = true;
    window.addEventListener("online",  this.onOnline);
    window.addEventListener("offline", this.onOffline);
  }

  stop(): void {
    if (!this.listening) return;
    this.listening = false;
    window.removeEventListener("online",  this.onOnline);
    window.removeEventListener("offline", this.onOffline);
  }

  onChange(handler: BrowserNetworkHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }
}

export const networkMonitor = new NetworkMonitor();
