"use client";

import "./HistoryTimeline.css";
import type { RequestHistoryResponse } from "@apihub/api-client";

interface Props {
  items: RequestHistoryResponse[];
}

interface DailyExecution {
  date: string;
  successful: number;
  failed: number;
}

export function HistoryTimeline({ items }: Props) {
  const dailyData = new Map<string, DailyExecution>();

  for (const item of items) {
    const date = new Date(item.startedAt).toLocaleDateString();
    const current = dailyData.get(date) ?? { date, successful: 0, failed: 0 };

    if (item.isSuccessful) {
      current.successful++;
    } else {
      current.failed++;
    }

    dailyData.set(date, current);
  }

  const data = [...dailyData.values()].reverse();
  const maxCount = Math.max(1, ...data.map((item) => item.successful + item.failed));

  if (data.length === 0) {
    return <p>No execution data available.</p>;
  }

  return (
    <section className="history-timeline">
      <h3>Execution Trends</h3>

      <div className="history-timeline-legend">
        <span>🟢 Successful</span>
        <span>🔴 Failed</span>
      </div>

      <div className="history-timeline-chart">
        {data.map((item) => {
          const total = item.successful + item.failed;

          return (
            <div className="history-timeline-day" key={item.date}>
              <div className="history-timeline-bar-container">
                <div
                  className="history-timeline-bar"
                  style={{ height: `${(total / maxCount) * 100}%` }}
                >
                  <div
                    className="history-timeline-success"
                    style={{ height: `${(item.successful / total) * 100}%` }}
                  />
                  <div
                    className="history-timeline-failed"
                    style={{ height: `${(item.failed / total) * 100}%` }}
                  />
                </div>
              </div>

              <strong>{total}</strong>
              <small>{item.date}</small>
            </div>
          );
        })}
      </div>
    </section>
  );
}
