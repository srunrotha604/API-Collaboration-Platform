"use client";

import "./HistoryDurationChart.css";
import type { RequestHistoryResponse } from "@apihub/api-client";
import { formatDuration } from "@apihub/utils";

interface Props {
  items: RequestHistoryResponse[];
}

export function HistoryDurationChart({ items }: Props) {
  const executions = [...items].reverse();

  if (executions.length === 0) {
    return (
      <section className="history-duration-chart">
        <h3>Response Time Trends</h3>
        <p>No execution data available.</p>
      </section>
    );
  }

  const maxDuration = Math.max(1, ...executions.map((item) => item.durationMs));
  const averageDuration =
    executions.reduce((total, item) => total + item.durationMs, 0) / executions.length;

  return (
    <section className="history-duration-chart">
      <h3>Response Time Trends</h3>

      <div className="history-duration-summary">
        <span>
          Average: <strong>{formatDuration(averageDuration)}</strong>
        </span>
        <span>
          Slowest: <strong>{formatDuration(maxDuration)}</strong>
        </span>
      </div>

      <div className="history-duration-bars">
        {executions.map((item) => (
          <div className="history-duration-item" key={item.id}>
            <div
              className="history-duration-bar-container"
              title={`${item.durationMs} ms`}
            >
              <div
                className="history-duration-bar"
                style={{
                  height: `${Math.max(2, (item.durationMs / maxDuration) * 100)}%`,
                }}
              />
            </div>

            <small>
              {new Date(item.startedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </small>

            <span>{formatDuration(item.durationMs)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
