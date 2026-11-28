import { formatDuration } from "@apihub/utils";
import type { ExecutionTimeSeriesResponse } from "@apihub/api-client";

interface Props {
  timeSeries: ExecutionTimeSeriesResponse | null;
}

const W = 800;
const H = 260;
const PAD = { top: 20, right: 70, bottom: 48, left: 54 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;

export function ExecutionTimeSeriesChart({ timeSeries }: Props) {
  if (!timeSeries) {
    return (
      <div className="cad__section">
        <h3 className="cad__section-title">Execution Trends</h3>
        <p className="cad__empty">Select a start date and end date to view execution trends.</p>
      </div>
    );
  }

  const { points, interval } = timeSeries;

  if (points.length === 0) {
    return (
      <div className="cad__section">
        <h3 className="cad__section-title">Execution Trends</h3>
        <p className="cad__empty">No data for the selected period.</p>
      </div>
    );
  }

  const maxCount = Math.max(1, ...points.map((p) => p.totalExecutions));
  const maxDuration = Math.max(1, ...points.map((p) => p.averageDurationMs));

  const barW = Math.max(2, Math.floor((PLOT_W / points.length) * 0.7));
  const step = PLOT_W / points.length;

  const xOf = (i: number) => PAD.left + i * step + step / 2;
  const yDurOf = (v: number) => PAD.top + PLOT_H - (v / maxDuration) * PLOT_H;

  const durationPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yDurOf(p.averageDurationMs).toFixed(1)}`)
    .join(" ");

  const labelEvery = Math.max(1, Math.ceil(points.length / 8));

  const formatLabel = (ts: string) => {
    const d = new Date(ts);
    return interval === "hour"
      ? `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:00`
      : `${d.getMonth() + 1}/${d.getDate()}`;
  };

  const countTicks = 4;
  const durTicks = 4;

  return (
    <div className="cad__section">
      <h3 className="cad__section-title">Execution Trends</h3>

      <div style={{ display: "flex", gap: "16px", marginBottom: "8px", fontSize: "11px" }}>
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <span style={{ display: "inline-block", width: 10, height: 10, background: "#10b981", borderRadius: 2 }} />
          Successful
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <span style={{ display: "inline-block", width: 10, height: 10, background: "#ef4444", borderRadius: 2 }} />
          Failed
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
          <span style={{ display: "inline-block", width: 10, height: 2, background: "#f59e0b", verticalAlign: "middle" }} />
          Avg duration (right axis)
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height: "auto", display: "block" }}
        aria-label="Execution time series chart"
      >
        {/* Grid lines */}
        {Array.from({ length: countTicks + 1 }, (_, i) => {
          const y = PAD.top + (PLOT_H / countTicks) * i;
          const v = Math.round(maxCount - (maxCount / countTicks) * i);
          return (
            <g key={i}>
              <line x1={PAD.left} x2={PAD.left + PLOT_W} y1={y} y2={y} stroke="#e5e7eb" strokeWidth={1} />
              <text x={PAD.left - 6} y={y + 4} textAnchor="end" fontSize={10} fill="#9ca3af">{v.toLocaleString()}</text>
            </g>
          );
        })}

        {/* Right axis (duration) ticks */}
        {Array.from({ length: durTicks + 1 }, (_, i) => {
          const y = PAD.top + (PLOT_H / durTicks) * i;
          const v = maxDuration - (maxDuration / durTicks) * i;
          return (
            <text key={i} x={PAD.left + PLOT_W + 6} y={y + 4} textAnchor="start" fontSize={10} fill="#f59e0b">
              {formatDuration(v)}
            </text>
          );
        })}

        {/* Stacked bars */}
        {points.map((p, i) => {
          const x = xOf(i) - barW / 2;
          const successH = (p.successfulExecutions / maxCount) * PLOT_H;
          const failH = (p.failedExecutions / maxCount) * PLOT_H;
          const bottom = PAD.top + PLOT_H;
          return (
            <g key={i}>
              <rect x={x} y={bottom - successH - failH} width={barW} height={failH} fill="#ef4444" />
              <rect x={x} y={bottom - successH} width={barW} height={successH} fill="#10b981" />
            </g>
          );
        })}

        {/* Duration line */}
        <path d={durationPath} fill="none" stroke="#f59e0b" strokeWidth={2} strokeLinejoin="round" />

        {/* Duration dots */}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={xOf(i)}
            cy={yDurOf(p.averageDurationMs)}
            r={3}
            fill="#f59e0b"
          />
        ))}

        {/* X-axis labels */}
        {points.map((p, i) =>
          i % labelEvery === 0 ? (
            <text
              key={i}
              x={xOf(i)}
              y={PAD.top + PLOT_H + 16}
              textAnchor="middle"
              fontSize={10}
              fill="#6b7280"
            >
              {formatLabel(p.timestamp)}
            </text>
          ) : null
        )}

        {/* Axis borders */}
        <line x1={PAD.left} x2={PAD.left} y1={PAD.top} y2={PAD.top + PLOT_H} stroke="#d1d5db" strokeWidth={1} />
        <line x1={PAD.left} x2={PAD.left + PLOT_W} y1={PAD.top + PLOT_H} y2={PAD.top + PLOT_H} stroke="#d1d5db" strokeWidth={1} />
      </svg>
    </div>
  );
}
