import { formatDuration } from "@apihub/utils";
import type { PerformanceRegressionResponse } from "@apihub/api-client";

interface Props {
  regressions: PerformanceRegressionResponse;
  threshold: number;
}

export function PerformanceRegressionSection({ regressions, threshold }: Props) {
  const { regressions: items, currentPeriodFrom, currentPeriodTo, previousPeriodFrom, previousPeriodTo } = regressions;

  return (
    <div className="cad__section">
      <h3 className="cad__section-title">
        Performance Regressions
        {items.length > 0 && (
          <span style={{ marginLeft: "8px", fontSize: "12px", fontWeight: 400, color: "#9ca3af" }}>
            {items.length} request{items.length !== 1 ? "s" : ""} degraded &gt;{threshold}%
          </span>
        )}
      </h3>

      <div style={{ fontSize: "11px", color: "#6b7280", marginBottom: "12px" }}>
        Current: {new Date(currentPeriodFrom).toLocaleDateString()} – {new Date(currentPeriodTo).toLocaleDateString()}
        {" · "}
        Previous: {new Date(previousPeriodFrom).toLocaleDateString()} – {new Date(previousPeriodTo).toLocaleDateString()}
      </div>

      {items.length === 0 ? (
        <p className="cad__empty">No regressions detected above the configured threshold.</p>
      ) : (
        <div className="cad__table-wrapper">
          <table className="cad__table">
            <thead>
              <tr>
                <th>Request</th>
                <th>Method</th>
                <th>Prev avg</th>
                <th>Curr avg</th>
                <th>Increase</th>
                <th>Prev runs</th>
                <th>Curr runs</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => {
                const severe = r.increasePercentage >= threshold * 2;
                return (
                  <tr key={r.requestId}>
                    <td>{r.requestName}</td>
                    <td><span className="cad__method">{r.method}</span></td>
                    <td>{formatDuration(r.previousAverageDurationMs)}</td>
                    <td>{formatDuration(r.currentAverageDurationMs)}</td>
                    <td>
                      <span
                        style={{
                          fontWeight: 600,
                          color: severe ? "#b91c1c" : "#d97706",
                        }}
                      >
                        +{r.increasePercentage.toFixed(1)}%
                      </span>
                    </td>
                    <td>{r.previousExecutionCount.toLocaleString()}</td>
                    <td>{r.currentExecutionCount.toLocaleString()}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
