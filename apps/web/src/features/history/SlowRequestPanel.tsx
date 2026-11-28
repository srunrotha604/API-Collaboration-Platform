"use client";

import "./SlowRequestPanel.css";
import { useState } from "react";
import type { RequestHistoryResponse } from "@apihub/api-client";
import { formatDuration } from "@apihub/utils";
import {
  analyzeSlowRequests,
  DEFAULT_SLOW_REQUEST_SETTINGS,
  type SlowRequestSettings,
} from "@/lib/slow-request";
import {
  loadSlowRequestSettings,
  saveSlowRequestSettings,
} from "@/lib/slow-request-settings";

interface Props {
  items: RequestHistoryResponse[];
}

export function SlowRequestPanel({ items }: Props) {
  const [settings, setSettings] = useState<SlowRequestSettings>(
    loadSlowRequestSettings
  );

  const analysis = analyzeSlowRequests(items, settings);

  function updateSettings(updates: Partial<SlowRequestSettings>) {
    setSettings((current) => {
      const next = { ...current, ...updates };
      saveSlowRequestSettings(next);
      return next;
    });
  }

  return (
    <section className="slow-request-panel">
      <h3>Slow Execution Detection</h3>

      <div className="slow-request-settings">
        <label>
          Detection mode
          <select
            value={settings.mode}
            onChange={(event) =>
              updateSettings({ mode: event.target.value as SlowRequestSettings["mode"] })
            }
          >
            <option value="average">Average-based</option>
            <option value="fixed">Fixed threshold</option>
          </select>
        </label>

        {settings.mode === "average" ? (
          <label>
            Average multiplier
            <select
              value={settings.multiplier}
              onChange={(event) =>
                updateSettings({ multiplier: Number(event.target.value) })
              }
            >
              <option value={1.5}>1.5×</option>
              <option value={2}>2×</option>
              <option value={3}>3×</option>
            </select>
          </label>
        ) : (
          <label>
            Threshold (milliseconds)
            <input
              type="number"
              min={1}
              max={300000}
              value={settings.thresholdMs}
              onChange={(event) =>
                updateSettings({
                  thresholdMs: Math.min(300000, Math.max(1, Number(event.target.value) || 1)),
                })
              }
            />
          </label>
        )}

        <button
          type="button"
          onClick={() => {
            setSettings(DEFAULT_SLOW_REQUEST_SETTINGS);
            saveSlowRequestSettings(DEFAULT_SLOW_REQUEST_SETTINGS);
          }}
        >
          Reset settings
        </button>
      </div>

      <div className="slow-request-summary">
        <div>
          <small>Average duration</small>
          <strong>{formatDuration(analysis.averageDurationMs)}</strong>
        </div>
        <div>
          <small>Slow threshold</small>
          <strong>{formatDuration(analysis.slowThresholdMs)}</strong>
        </div>
        <div>
          <small>Slow executions</small>
          <strong>{analysis.slowExecutions.length}</strong>
        </div>
      </div>

      {analysis.slowExecutions.length === 0 ? (
        <p>No unusually slow executions detected.</p>
      ) : (
        <div className="slow-request-list">
          {analysis.slowExecutions.map((item) => (
            <div className="slow-request-item" key={item.id}>
              <span>{item.method} {item.url}</span>
              <strong>{formatDuration(item.durationMs)}</strong>
              <small>{new Date(item.startedAt).toLocaleString()}</small>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
