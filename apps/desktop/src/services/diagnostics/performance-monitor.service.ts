// Tracks application performance metrics and persists recent entries to
// localStorage so the diagnostics panel can display them across reloads.
// No sensitive data (tokens, request bodies, URLs) is ever recorded.

export interface TimedEntry {
  label: string;
  durationMs: number;
  recordedAt: string;
}

export interface StartupMetrics {
  appStartupMs: number | null;
  appReadyAt: string | null;
}

interface StoredMetrics {
  startup: StartupMetrics;
  screenLoads: TimedEntry[];
  syncDurations: TimedEntry[];
  cacheQueryDurations: TimedEntry[];
}

const STORAGE_KEY = "apihub_perf_metrics";
const MAX_ENTRIES = 20;

function emptyMetrics(): StoredMetrics {
  return {
    startup: { appStartupMs: null, appReadyAt: null },
    screenLoads: [],
    syncDurations: [],
    cacheQueryDurations: [],
  };
}

function loadFromStorage(): StoredMetrics {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyMetrics();
    return JSON.parse(raw) as StoredMetrics;
  } catch {
    return emptyMetrics();
  }
}

function saveToStorage(m: StoredMetrics): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(m));
  } catch { /* non-critical */ }
}

function addEntry(list: TimedEntry[], entry: TimedEntry): TimedEntry[] {
  return [entry, ...list].slice(0, MAX_ENTRIES);
}

class PerformanceMonitorService {
  private startMark = 0;
  private metrics: StoredMetrics;

  constructor() {
    this.metrics = loadFromStorage();
  }

  // ── Startup timing ─────────────────────────────────────────────────────────

  markAppStart(): void {
    this.startMark = performance.now();
  }

  markAppReady(): void {
    if (this.startMark === 0) return;
    const durationMs = Math.round(performance.now() - this.startMark);
    const appReadyAt = new Date().toISOString();
    this.metrics = {
      ...this.metrics,
      startup: { appStartupMs: durationMs, appReadyAt },
    };
    saveToStorage(this.metrics);
    this.startMark = 0;
  }

  // ── Screen load timing ─────────────────────────────────────────────────────

  startScreenTimer(screen: string): () => void {
    const t0 = performance.now();
    return () => {
      const durationMs = Math.round(performance.now() - t0);
      this.recordScreenLoad(screen, durationMs);
    };
  }

  recordScreenLoad(screen: string, durationMs: number): void {
    const entry: TimedEntry = {
      label: screen,
      durationMs,
      recordedAt: new Date().toISOString(),
    };
    this.metrics = {
      ...this.metrics,
      screenLoads: addEntry(this.metrics.screenLoads, entry),
    };
    saveToStorage(this.metrics);
  }

  // ── Sync timing ────────────────────────────────────────────────────────────

  startSyncTimer(label: string): () => void {
    const t0 = performance.now();
    return () => {
      const durationMs = Math.round(performance.now() - t0);
      this.recordSync(label, durationMs);
    };
  }

  recordSync(label: string, durationMs: number): void {
    const entry: TimedEntry = {
      label,
      durationMs,
      recordedAt: new Date().toISOString(),
    };
    this.metrics = {
      ...this.metrics,
      syncDurations: addEntry(this.metrics.syncDurations, entry),
    };
    saveToStorage(this.metrics);
  }

  // ── Cache query timing ─────────────────────────────────────────────────────

  startCacheTimer(operation: string): () => void {
    const t0 = performance.now();
    return () => {
      const durationMs = Math.round(performance.now() - t0);
      if (durationMs > 5) {
        this.recordCacheQuery(operation, durationMs);
      }
    };
  }

  recordCacheQuery(operation: string, durationMs: number): void {
    const entry: TimedEntry = {
      label: operation,
      durationMs,
      recordedAt: new Date().toISOString(),
    };
    this.metrics = {
      ...this.metrics,
      cacheQueryDurations: addEntry(this.metrics.cacheQueryDurations, entry),
    };
    saveToStorage(this.metrics);
  }

  // ── Memory ─────────────────────────────────────────────────────────────────

  getMemoryUsageMb(): number | null {
    // `performance.memory` is non-standard — available in Chromium WebView2 on
    // Windows; not available on macOS WebKit. Treat as optional.
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    if (!mem) return null;
    return Math.round(mem.usedJSHeapSize / (1024 * 1024) * 10) / 10;
  }

  // ── Read metrics ───────────────────────────────────────────────────────────

  getMetrics(): StoredMetrics {
    return this.metrics;
  }

  clearMetrics(): void {
    this.metrics = emptyMetrics();
    saveToStorage(this.metrics);
  }
}

export const performanceMonitor = new PerformanceMonitorService();
