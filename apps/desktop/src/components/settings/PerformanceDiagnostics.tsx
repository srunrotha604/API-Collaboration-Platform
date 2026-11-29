import { useCallback, useEffect, useState } from "react";
import "./PerformanceDiagnostics.css";
import { performanceMonitor, type TimedEntry } from "../../services/diagnostics/performance-monitor.service";
import { dataIntegrityService, type DatabaseStatistics } from "../../services/storage/data-integrity.service";

// ── Helpers ────────────────────────────────────────────────────────────────

function formatMs(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function durationClass(ms: number): string {
  if (ms > 2000) return "pd__duration--slow";
  if (ms > 500) return "pd__duration--warn";
  return "pd__duration--ok";
}

// ── Icons ──────────────────────────────────────────────────────────────────

function ZapIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
    </svg>
  );
}

function DatabaseIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="9" ry="3"/>
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
    </svg>
  );
}

function SyncIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/>
      <polyline points="1 20 1 14 7 14"/>
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
    </svg>
  );
}

function MemoryIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="6" width="20" height="12" rx="2"/>
      <path d="M6 10v4M10 10v4M14 10v4M18 10v4"/>
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/>
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/>
      <path d="M19 6l-1 14H6L5 6"/>
      <path d="M10 11v6M14 11v6"/>
      <path d="M9 6V4h6v2"/>
    </svg>
  );
}

// ── Entry list ─────────────────────────────────────────────────────────────

function EntryList({ entries, emptyMessage }: { entries: TimedEntry[]; emptyMessage: string }) {
  if (entries.length === 0) {
    return <p className="pd__empty">{emptyMessage}</p>;
  }
  return (
    <ul className="pd__entry-list">
      {entries.map((e, i) => (
        <li key={i} className="pd__entry">
          <span className="pd__entry-label">{e.label}</span>
          <span className={`pd__duration ${durationClass(e.durationMs)}`}>
            {formatMs(e.durationMs)}
          </span>
        </li>
      ))}
    </ul>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export function PerformanceDiagnostics() {
  const [dbStats, setDbStats] = useState<DatabaseStatistics | null>(null);
  const [dbLoading, setDbLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [cleared, setCleared] = useState(false);

  const metrics = performanceMonitor.getMetrics();
  const memMb = performanceMonitor.getMemoryUsageMb();

  const loadDbStats = useCallback(async () => {
    setDbLoading(true);
    try {
      const stats = await dataIntegrityService.getDatabaseStatistics();
      setDbStats(stats);
    } catch {
      setDbStats(null);
    } finally {
      setDbLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDbStats();
  }, [loadDbStats, refreshKey]);

  function handleRefresh() {
    setRefreshKey((k) => k + 1);
  }

  function handleClear() {
    performanceMonitor.clearMetrics();
    setCleared(true);
    setTimeout(() => setCleared(false), 2000);
    setRefreshKey((k) => k + 1);
  }

  const { startup, screenLoads, syncDurations, cacheQueryDurations } = metrics;

  return (
    <div className="pd">
      <div className="pd__header">
        <h2 className="pd__title">Performance Diagnostics</h2>
        <div className="pd__header-actions">
          {cleared && <span className="pd__cleared-msg">Cleared.</span>}
          <button type="button" className="pd__action-btn" onClick={handleRefresh} title="Refresh">
            <RefreshIcon /> Refresh
          </button>
          <button type="button" className="pd__action-btn pd__action-btn--danger" onClick={handleClear} title="Clear recorded metrics">
            <TrashIcon /> Clear
          </button>
        </div>
      </div>

      {/* ── Startup ── */}
      <section className="pd__section">
        <h3 className="pd__section-title">
          <span className="pd__section-icon"><ZapIcon /></span>
          Startup
        </h3>
        {startup.appStartupMs !== null ? (
          <div className="pd__info-grid">
            <div className="pd__info-row">
              <span className="pd__info-label">App startup time</span>
              <span className={`pd__duration ${durationClass(startup.appStartupMs)}`}>
                {formatMs(startup.appStartupMs)}
              </span>
            </div>
            {startup.appReadyAt && (
              <div className="pd__info-row">
                <span className="pd__info-label">Last started</span>
                <span className="pd__info-value">{formatDate(startup.appReadyAt)}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="pd__empty">No startup timing recorded yet. Restart the application to capture it.</p>
        )}
      </section>

      {/* ── Memory ── */}
      {memMb !== null && (
        <section className="pd__section">
          <h3 className="pd__section-title">
            <span className="pd__section-icon"><MemoryIcon /></span>
            Memory
          </h3>
          <div className="pd__info-grid">
            <div className="pd__info-row">
              <span className="pd__info-label">JS heap used</span>
              <span className="pd__info-value">{memMb} MB</span>
            </div>
          </div>
        </section>
      )}

      {/* ── Cache ── */}
      <section className="pd__section">
        <h3 className="pd__section-title">
          <span className="pd__section-icon"><DatabaseIcon /></span>
          Cache Database
        </h3>
        {dbLoading ? (
          <p className="pd__empty">Loading…</p>
        ) : dbStats ? (
          <>
            <div className="pd__info-grid">
              <div className="pd__info-row">
                <span className="pd__info-label">Database size</span>
                <span className="pd__info-value">{formatBytes(dbStats.sizeBytes)}</span>
              </div>
              <div className="pd__info-row">
                <span className="pd__info-label">Free pages</span>
                <span className="pd__info-value">{dbStats.freelistCount}</span>
              </div>
            </div>
            <div className="pd__table-counts">
              {Object.entries(dbStats.tableRowCounts).map(([table, count]) => (
                <div key={table} className="pd__table-row">
                  <span className="pd__table-name">{table.replace(/^cached_/, "").replace(/_/g, " ")}</span>
                  <span className="pd__table-count">{count < 0 ? "—" : count} rows</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="pd__empty">Could not load database statistics.</p>
        )}
      </section>

      {/* ── Sync durations ── */}
      <section className="pd__section">
        <h3 className="pd__section-title">
          <span className="pd__section-icon"><SyncIcon /></span>
          Synchronization
        </h3>
        <EntryList
          entries={syncDurations}
          emptyMessage="No sync operations recorded yet."
        />
      </section>

      {/* ── Screen loads ── */}
      <section className="pd__section">
        <h3 className="pd__section-title">
          <span className="pd__section-icon"><ZapIcon /></span>
          Screen Loads
        </h3>
        <EntryList
          entries={screenLoads}
          emptyMessage="No screen load times recorded yet."
        />
      </section>

      {/* ── Slow cache queries ── */}
      {cacheQueryDurations.length > 0 && (
        <section className="pd__section">
          <h3 className="pd__section-title">
            <span className="pd__section-icon"><DatabaseIcon /></span>
            Slow Cache Queries (&gt;5 ms)
          </h3>
          <EntryList entries={cacheQueryDurations} emptyMessage="" />
        </section>
      )}

      <p className="pd__note">
        Metrics are stored locally on this device. No personal data, tokens, or request content is recorded.
      </p>
    </div>
  );
}
